export type AccountType = 'bireysel' | 'kurumsal';

export type Profile = {
  id: string;
  full_name: string | null;
  avatar_url: string | null;
  phone: string | null;
  phone_verified: boolean;
  account_type: AccountType;
  city: string | null;
  district: string | null;
  created_at: string;
  updated_at: string;
};

// İstemcinin güncelleyebildiği kolonlar (bkz. 0001_profiles.sql column-level grant).
export type ProfileUpdate = Partial<
  Pick<Profile, 'full_name' | 'avatar_url' | 'city' | 'district'>
>;

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: Profile;
        Insert: never;
        Update: ProfileUpdate;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
