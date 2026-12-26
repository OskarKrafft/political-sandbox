using System;
using System.IO;
using UnityEngine;
using UnityEngine.Rendering;

// Only a renderer. The kit contains a synthetic campaign and precomputed
// geometry, never a second copy of the economic or political rules.
public sealed class YardViewer : MonoBehaviour
{
    [Serializable] public class Frame
    {
        public string city, status, mesh;
        public int months, minimum, grantPct, annual;
        public bool proposed;
        public double federal, progress, @operator;
    }

    [Serializable] public class Recording { public int version, seed; public Frame[] frames; }

    private Recording recording;
    private Camera view;
    private Material surface;
    private MeshFilter district, site;
    private int city, step;
    private float yaw = 29, tilt = 33, zoom = 1;
    private bool english;
    private readonly string[] de = { "Heute", "40 % Förderung", "Mindestförderung", "Ohne Entwurf", "Nach 24 Monaten" };
    private readonly string[] en = { "Today", "40% grant", "Minimum grant", "Without bill", "After 24 months" };

    [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.AfterSceneLoad)]
    private static void StartViewer()
    {
        // This is a standalone project. Leave the user's scene on disk alone.
        foreach (var cam in Camera.allCameras) cam.enabled = false;
        foreach (var light in FindObjectsByType<Light>(FindObjectsSortMode.None)) light.enabled = false;
        new GameObject("Majorities").AddComponent<YardViewer>().Setup();
    }

    private void Setup()
    {
        recording = JsonUtility.FromJson<Recording>(Resources.Load<TextAsset>("yard").text);
        if (recording.version != 1 || recording.frames.Length != 10)
            throw new InvalidDataException("Unknown recording");
        view = gameObject.AddComponent<Camera>();
        view.clearFlags = CameraClearFlags.SolidColor;
        view.backgroundColor = new Color32(185,218,218,255);
        view.orthographic = true;
        view.farClipPlane = 360;
        var sun = new GameObject("Evening light").AddComponent<Light>();
        sun.type = LightType.Directional;
        sun.transform.rotation = Quaternion.LookRotation(new Vector3(46,-74,37));
        sun.color = new Color32(255,235,204,255);
        sun.intensity = 1.15f;
        sun.shadows = LightShadows.Soft;
        QualitySettings.shadowDistance = 270;
        QualitySettings.shadows = ShadowQuality.All;
        RenderSettings.ambientMode = AmbientMode.Trilight;
        RenderSettings.ambientSkyColor = new Color(.76f,.76f,.78f);
        RenderSettings.ambientEquatorColor = new Color(.65f,.7f,.75f);
        RenderSettings.ambientGroundColor = new Color(.43f,.51f,.64f);
        surface = new Material(Resources.Load<Shader>("YardColour"));
        district = Layer("District");
        site = Layer("Site");
        Show(0,0);
    }

    private MeshFilter Layer(string label)
    {
        var layer = new GameObject(label);
        layer.AddComponent<MeshRenderer>().sharedMaterial = surface;
        return layer.AddComponent<MeshFilter>();
    }

    public static Mesh Decode(byte[] data)
    {
        if (data.Length == 0 || data.Length % 108 != 0)
            throw new InvalidDataException("Expected triangles of 3 x 9 floats");
        int count = data.Length / 36;
        var vertices = new Vector3[count];
        var normals = new Vector3[count];
        var colours = new Color[count];
        var indices = new int[count];
        using (var stream = new BinaryReader(new MemoryStream(data))) {
            for (int i=0; i<count; i++) {
                // Three.js uses a right-handed coordinate system. Reflect z and
                // reverse each triangle, keeping the light and camera in sync.
                vertices[i] = new Vector3(stream.ReadSingle(),stream.ReadSingle(),-stream.ReadSingle());
                normals[i] = new Vector3(stream.ReadSingle(),stream.ReadSingle(),-stream.ReadSingle());
                var rgb = new Color(stream.ReadSingle(),stream.ReadSingle(),stream.ReadSingle(),1);
                colours[i] = QualitySettings.activeColorSpace == ColorSpace.Linear ? rgb : rgb.gamma;
                indices[i] = i - i%3 + (2 - i%3);
            }
        }
        var result = new Mesh { indexFormat = IndexFormat.UInt32 };
        result.vertices = vertices;
        result.normals = normals;
        result.colors = colours;
        result.triangles = indices;
        result.RecalculateBounds();
        return result;
    }

    private void LoadLayer(MeshFilter layer, string key)
    {
        if (layer.sharedMesh != null) {
            if (layer.sharedMesh.name == key) return;
            Destroy(layer.sharedMesh);
        }
        var mesh = Decode(Resources.Load<TextAsset>(key).bytes);
        mesh.name = key;
        layer.sharedMesh = mesh;
    }

    private void Show(int place, int index)
    {
        city = place;
        step = index;
        Frame f = recording.frames[city*5+step];
        LoadLayer(district,f.city);
        LoadLayer(site,f.mesh);
    }

    private void LateUpdate()
    {
        if (!view) return;
        int pad = Mathf.Min(70,Screen.height/6);
        view.pixelRect = new Rect(0,pad,Screen.width,Screen.height-pad*2);
        view.orthographicSize = Mathf.Max(26,38*(Screen.height-pad*2)/Screen.width)/zoom;
        float a = yaw*Mathf.Deg2Rad, t = tilt*Mathf.Deg2Rad;
        Vector3 target = Vector3.up*2;
        view.transform.position = target + 145*new Vector3(Mathf.Sin(a)*Mathf.Cos(t),Mathf.Sin(t),-Mathf.Cos(a)*Mathf.Cos(t));
        view.transform.LookAt(target);
    }

    private string T(string german,string other) { return english ? other : german; }
    private void OnGUI()
    {
        if (recording == null) return;
        var e = Event.current;
        if (e.type == EventType.MouseDrag && e.button == 0 && e.mousePosition.y > 70 && e.mousePosition.y < Screen.height-70) {
            yaw -= .34f*e.delta.x;
            tilt = Mathf.Clamp(tilt+.25f*e.delta.y,22,76);
        }
        if (e.type == EventType.KeyDown && e.character >= '1' && e.character <= '5')
            Show(city,e.character-'1');
        float scale = Mathf.Min(1.6f,Screen.width/850f);
        GUI.matrix = Matrix4x4.Scale(new Vector3(scale,scale,1));
        float w = Screen.width/scale;
        float h = Screen.height/scale;
        float bar = Mathf.Min(70,Screen.height/6)/scale;
        GUI.color = new Color(.07f,.11f,.14f);
        GUI.DrawTexture(new Rect(0,0,w,bar),Texture2D.whiteTexture);
        GUI.DrawTexture(new Rect(0,h-bar,w,bar),Texture2D.whiteTexture);
        GUI.color = Color.white;
        if (GUI.Button(new Rect(4,4,126,bar-8),city==0?"Duisburg  ›":"Leipzig  ›")) Show(1-city,step);
        float width = (w-204)/5;
        for(int i=0;i<5;i++) {
            GUI.backgroundColor = step==i ? Color.cyan : Color.white;
            if (GUI.Button(new Rect(135+width*i,4,width-3,bar-8),(i+1)+" · "+(english?en:de)[i])) Show(city,i);
        }
        GUI.backgroundColor = Color.white;
        if (GUI.Button(new Rect(w-65,4,60,bar-8),english?"DE":"EN")) english = !english;
        Frame frame = recording.frames[city*5+step];
        string status = frame.status=="open"?T("In Betrieb","Open for freight"):
                        frame.status=="refused"?T("Betreiber lehnt ab","Operator declines"):
                        frame.status=="building"?T("Im Bau","Under construction"):T("Kein Auftrag","No order");
        string phase = frame.months==0 ? T("Heute","Today") : T("Vorschau · Monat ","Preview · month ")+frame.months;
        string share = frame.proposed ? frame.grantPct+T(" % Zuschuss","% grant") : T("Geltendes Recht","Current law");
        GUI.Label(new Rect(8,h-bar,w-279,bar),phase+"  /  "+status+"  /  "+Math.Floor(frame.progress*100)+" %\n"+
            share+"  ·  "+T("Bund ","Federal ")+frame.federal.ToString("0.##")+" M€  ·  "+T("Betreiber ","Operator ")+frame.@operator.ToString("0.##")+" M€");
        if (GUI.Button(new Rect(w-270,h-bar+4,45,bar-8),"<")) yaw-=25;
        if (GUI.Button(new Rect(w-222,h-bar+4,45,bar-8),">")) yaw+=25;
        if (GUI.Button(new Rect(w-174,h-bar+4,45,bar-8),"-")) zoom=Mathf.Max(.56f,zoom/1.25f);
        if (GUI.Button(new Rect(w-126,h-bar+4,45,bar-8),"+")) zoom=Mathf.Min(2.4f,zoom*1.25f);
        if (GUI.Button(new Rect(w-78,h-bar+4,74,bar-8),"Reset")) { yaw=29; tilt=33; zoom=1; }
    }

    private void OnDestroy()
    {
        if (site) Destroy(site.sharedMesh);
        if (district) Destroy(district.sharedMesh);
        if (surface) Destroy(surface);
    }
}
