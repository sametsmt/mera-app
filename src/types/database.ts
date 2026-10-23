export type AccountType = 'bireysel' | 'kurumsal';

// İstemcinin okuyabildiği kolonlar (0008: kolon düzeyi select). phone / phone_verified tabloda durur ama okunamaz;
// numara profile_private'tadır. Bu yüzden profiles için select('*') KULLANMA.
export type Profile = {
  id: string;
  full_name: string | null;
  avatar_url: string | null;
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

// 0008: yalnızca sahibi okur/yazar. phone normalize 05XXXXXXXXX; numarasız show_phone = true olamaz.
export type ProfilePrivate = {
  user_id: string;
  phone: string | null;
  show_phone: boolean;
  updated_at: string;
};

export type ProfilePrivateUpsert = {
  user_id: string;
  phone: string | null;
  show_phone: boolean;
};

export type Category = {
  id: number;
  slug: string;
  name: string;
  sort_order: number;
};

export type AnimalClass = {
  id: number;
  category_id: number;
  name: string;
  sort_order: number;
};

export type Breed = {
  id: number;
  category_id: number;
  name: string;
  sort_order: number;
};

export type ListingStatus = 'active' | 'sold' | 'removed' | 'pending' | 'rejected';
export type ListingGender = 'erkek' | 'disi' | 'karisik';

export type Listing = {
  id: string;
  seller_id: string;
  category_id: number;
  animal_class_id: number;
  breed_id: number | null;
  title: string;
  description: string | null;
  price: number;
  price_negotiable: boolean;
  quantity: number;
  gender: ListingGender | null;
  age_months: number | null;
  weight_kg: number | null;
  city: string;
  district: string;
  contact_phone: string | null;
  status: ListingStatus;
  expires_at: string;
  created_at: string;
  updated_at: string;
};

// İstemcinin ekleyebildiği kolonlar (bkz. 0002_listings.sql column-level grant).
// status default 'active'; expires_at istemciden yazılamaz.
export type ListingInsert = {
  seller_id: string;
  category_id: number;
  animal_class_id: number;
  breed_id?: number | null;
  title: string;
  description?: string | null;
  price: number;
  price_negotiable?: boolean;
  quantity?: number;
  gender?: ListingGender | null;
  age_months?: number | null;
  weight_kg?: number | null;
  city: string;
  district: string;
  contact_phone?: string | null;
};

// İstemci status'u yalnızca active/sold/removed yapabilir; seller_id değiştirilemez.
export type ListingUpdate = Partial<Omit<ListingInsert, 'seller_id'>> & {
  status?: 'active' | 'sold' | 'removed';
};

export type ListingImage = {
  id: string;
  listing_id: string;
  path: string;
  thumb_path: string | null;
  position: number;
  created_at: string;
};

export type ListingImageInsert = {
  listing_id: string;
  path: string;
  thumb_path?: string | null;
  position?: number;
};

// path, thumb_path ve listing_id güncellenemez, yalnızca position.
export type ListingImageUpdate = { position?: number };

export type Favorite = {
  user_id: string;
  listing_id: string;
  created_at: string;
};

// created_at istemciden yazılamaz (bkz. 0005_favorites.sql); UPDATE yok.
export type FavoriteInsert = {
  user_id: string;
  listing_id: string;
};

export type ReportReason =
  | 'yaniltici'
  | 'sahte_dolandiricilik'
  | 'uygunsuz_icerik'
  | 'yasakli_urun'
  | 'diger';
// Konuşma şikayeti sebepleri (0012 report_conversation).
export type ConversationReportReason = 'spam' | 'sahte_dolandiricilik' | 'taciz' | 'uygunsuz_icerik' | 'diger';
export type ReportStatus = 'open' | 'reviewed' | 'dismissed' | 'actioned';

// İstemci reports'u okuyamaz (SELECT yok); bu tip yalnızca service_role/admin içindir (Aşama 5).
export type Report = {
  id: string;
  reporter_id: string | null;
  listing_id: string | null;
  seller_id: string | null;
  listing_title: string | null;
  reason: ReportReason;
  note: string | null;
  status: ReportStatus;
  created_at: string;
};

// seller_id, listing_title, status, id, created_at istemciden yazılamaz (bkz. 0006_reports_blocks.sql).
export type ReportInsert = {
  reporter_id: string;
  listing_id: string;
  reason: ReportReason;
  note?: string | null;
};

export type Block = {
  blocker_id: string;
  blocked_id: string;
  created_at: string;
};

export type BlockInsert = {
  blocker_id: string;
  blocked_id: string;
};

// 0009/0010: istemcinin okuyabildiği kolonlar. buyer_last_read_at / seller_last_read_at yetkisizdir: conversations ve
// messages için select('*') KULLANMA, açık kolon listesi kullan. Yazma yalnızca RPC ile.
export type Conversation = {
  id: string;
  listing_id: string | null;
  buyer_id: string;
  seller_id: string;
  listing_title: string;
  created_at: string;
  last_message_at: string;
};

export type Message = {
  id: string;
  conversation_id: string;
  sender_id: string;
  body: string;
  created_at: string;
};

// list_conversations / get_conversation dönüş satırı (aynı biçim).
export type ConversationRow = {
  conversation_id: string;
  listing_id: string | null;
  listing_title: string;
  other_user_id: string;
  other_full_name: string | null;
  other_avatar_url: string | null;
  is_buyer: boolean;
  last_message_body: string | null;
  last_message_sender_id: string | null;
  last_message_at: string;
  unread_count: number;
  can_send: boolean;
  // 0011: ilanın ilk fotoğrafı (thumb, yoksa tam yol). İlan silinmişse ya da fotoğrafsızsa null.
  listing_thumb_path: string | null;
};

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: Profile;
        Insert: never;
        Update: ProfileUpdate;
        Relationships: [];
      };
      profile_private: {
        Row: ProfilePrivate;
        Insert: ProfilePrivateUpsert;
        Update: Partial<Pick<ProfilePrivate, 'phone' | 'show_phone'>>;
        Relationships: [
          {
            foreignKeyName: 'profile_private_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: true;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      conversations: {
        Row: Conversation;
        Insert: never;
        Update: never;
        Relationships: [];
      };
      messages: {
        Row: Message;
        Insert: never;
        Update: never;
        Relationships: [];
      };
      categories: {
        Row: Category;
        Insert: never;
        Update: never;
        Relationships: [];
      };
      animal_classes: {
        Row: AnimalClass;
        Insert: never;
        Update: never;
        Relationships: [];
      };
      breeds: {
        Row: Breed;
        Insert: never;
        Update: never;
        Relationships: [];
      };
      listings: {
        Row: Listing;
        Insert: ListingInsert;
        Update: ListingUpdate;
        Relationships: [
          {
            foreignKeyName: 'listings_seller_id_fkey';
            columns: ['seller_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'listings_category_id_fkey';
            columns: ['category_id'];
            isOneToOne: false;
            referencedRelation: 'categories';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'listings_animal_class_id_fkey';
            columns: ['animal_class_id'];
            isOneToOne: false;
            referencedRelation: 'animal_classes';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'listings_breed_id_fkey';
            columns: ['breed_id'];
            isOneToOne: false;
            referencedRelation: 'breeds';
            referencedColumns: ['id'];
          },
        ];
      };
      listing_images: {
        Row: ListingImage;
        Insert: ListingImageInsert;
        Update: ListingImageUpdate;
        Relationships: [
          {
            foreignKeyName: 'listing_images_listing_id_fkey';
            columns: ['listing_id'];
            isOneToOne: false;
            referencedRelation: 'listings';
            referencedColumns: ['id'];
          },
        ];
      };
      favorites: {
        Row: Favorite;
        Insert: FavoriteInsert;
        Update: never;
        Relationships: [
          {
            foreignKeyName: 'favorites_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'favorites_listing_id_fkey';
            columns: ['listing_id'];
            isOneToOne: false;
            referencedRelation: 'listings';
            referencedColumns: ['id'];
          },
        ];
      };
      reports: {
        Row: Report;
        Insert: ReportInsert;
        Update: never;
        Relationships: [
          {
            foreignKeyName: 'reports_reporter_id_fkey';
            columns: ['reporter_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'reports_listing_id_fkey';
            columns: ['listing_id'];
            isOneToOne: false;
            referencedRelation: 'listings';
            referencedColumns: ['id'];
          },
        ];
      };
      blocks: {
        Row: Block;
        Insert: BlockInsert;
        Update: never;
        Relationships: [
          {
            foreignKeyName: 'blocks_blocker_id_fkey';
            columns: ['blocker_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'blocks_blocked_id_fkey';
            columns: ['blocked_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
    };
    Views: Record<string, never>;
    Functions: {
      // 0004: yalnızca sahibi, active ve süresi dolmuş/kalan <= 7 gün ilan için; yeni expires_at döner.
      // 0007: yalnızca çağıranın kendi hesabını siler (argümansız, auth.uid()).
      delete_my_account: {
        Args: Record<string, never>;
        Returns: undefined;
      };
      // 0008: ilan sahibinin numarası; yalnızca show_phone = true, ilan görünür ve iki yönlü engel yokken, aksi halde null.
      start_conversation: {
        Args: { p_listing_id: string; p_body: string };
        Returns: string;
      };
      send_message: {
        Args: { p_conversation_id: string; p_body: string };
        Returns: string;
      };
      report_conversation: {
        Args: { p_conversation_id: string; p_reason: string; p_note: string | null };
        Returns: undefined;
      };
      mark_conversation_read: {
        Args: { p_conversation_id: string };
        Returns: undefined;
      };
      list_conversations: {
        Args: { p_limit?: number; p_before?: string | null };
        Returns: ConversationRow[];
      };
      get_conversation: {
        Args: { p_conversation_id: string };
        Returns: ConversationRow[];
      };
      get_unread_message_count: {
        Args: Record<string, never>;
        Returns: number;
      };
      get_listing_phone: {
        Args: { p_listing_id: string };
        Returns: string | null;
      };
      renew_listing: {
        Args: { p_listing_id: string };
        Returns: string;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
