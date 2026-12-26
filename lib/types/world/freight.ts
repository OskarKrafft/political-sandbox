/** G66 pilot. Cumulative € million since the campaign began. */
export type FreightCity = 'duisburg' | 'leipzig';
export interface FreightProject {
  public: number;
  private: number;
  status: 'idle' | 'budget' | 'refused' | 'building' | 'open';
}
export interface FreightLedger {
  duisburg: FreightProject;
  leipzig: FreightProject;
  /** All additional infrastructure payments, including the two grants. */
  additional: number;
  /** The part of those payments spent outside the two sites. */
  elsewhere: number;
}
