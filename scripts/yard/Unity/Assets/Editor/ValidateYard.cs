using System;
using UnityEditor;
using UnityEngine;

public static class ValidateYard
{
    [MenuItem("Majorities/Check recording")]
    public static void Check()
    {
        var data = JsonUtility.FromJson<YardViewer.Recording>(Resources.Load<TextAsset>("yard").text);
        var shader = Resources.Load<Shader>("YardColour");
        if (shader == null || ShaderUtil.ShaderHasError(shader) || data.frames.Length != 10)
            throw new Exception("Check YardColour and yard.json");
        foreach (var frame in data.frames) {
            foreach (var key in new[] {frame.city, frame.mesh}) {
                Mesh mesh = YardViewer.Decode(Resources.Load<TextAsset>(key).bytes);
                if (mesh.vertexCount < 3 || mesh.bounds.size.x <= 0) throw new Exception(key);
                UnityEngine.Object.DestroyImmediate(mesh);
            }
        }
        Debug.Log("Majorities · 10 views loaded");
    }
}
