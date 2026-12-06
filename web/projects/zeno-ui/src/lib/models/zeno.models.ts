export type ZenoWidgetBlock =
  | {
      type: 'project_card';
      data: {
        slug: string;
        title: string;
        summary: string;
        techStack: string[];
        year: number;
        repoUrl?: string;
        liveUrl?: string;
      };
    }
  | {
      type: 'trip_card';
      data: {
        slug: string;
        title: string;
        location: string;
        dates: string;
        excerpt: string;
        coverImageUrl?: string;
      };
    }
  | {
      type: 'trip_map';
      data: {
        title: string;
        pins: Array<{
          label: string;
          country: string;
          lat: number;
          lng: number;
          postSlug?: string;
          highlight: string;
        }>;
      };
    }
  | {
      type: 'photo_carousel';
      data: {
        title: string;
        photos: Array<{
          url: string;
          caption: string;
          location?: string;
        }>;
      };
    }
  | {
      type: 'career_timeline';
      data: {
        title: string;
        items: Array<{
          period: string;
          role: string;
          organization: string;
          highlights: string[];
        }>;
      };
    }
  | {
      type: 'skills_chart';
      data: {
        title: string;
        metricLabel: string;
        bars: Array<{
          label: string;
          value: number;
          category?: string;
        }>;
      };
    }
  | {
      type: 'comparison_table';
      data: {
        title: string;
        columns: string[];
        rows: string[][];
      };
    };

export type ZenoCitationSourceType = 'project' | 'trip' | 'life' | 'linkedin' | 'persona';

export interface ZenoCitation {
  title: string;
  sourceType: ZenoCitationSourceType;
  slug?: string;
}

export interface ZenoResponse {
  messageId: string;
  replyMarkdown: string;
  widgets: ZenoWidgetBlock[];
  suggestedFollowUps: string[];
  citations: ZenoCitation[];
}

export interface ZenoChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

export interface ZenoChatMessage {
  id: string;
  role: 'user' | 'assistant';
  markdown: string;
  widgets?: ZenoWidgetBlock[];
  suggestedFollowUps?: string[];
  citations?: ZenoCitation[];
  timestamp: number;
  error?: {
    kind: 'rate_limit' | 'app_check' | 'paused' | 'generic';
    text: string;
  };
}

export interface ZenoNavigationEvent {
  type: 'project' | 'journal';
  slug: string;
}

export interface TripMeta {
  country?: string;
  region?: string;
  lat?: number;
  lng?: number;
  dates?: string;
  distanceMiles?: number;
}

export interface GalleryPhoto {
  url: string;
  caption?: string;
  location?: string;
}

export interface ProjectItem {
  id?: string;
  slug: string;
  title: string;
  summary: string;
  bodyMarkdown: string;
  techStack: string[];
  repoUrl?: string | null;
  liveUrl?: string | null;
  coverImageUrl?: string | null;
  featured: boolean;
  status: 'draft' | 'published';
  year: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface JournalPostItem {
  id?: string;
  slug: string;
  title: string;
  subtitle: string;
  category: 'travel' | 'life' | 'engineering';
  tags: string[];
  bodyMarkdown: string;
  coverImageUrl?: string | null;
  gallery?: GalleryPhoto[] | null;
  tripMeta?: TripMeta | null;
  status: 'draft' | 'published';
  publishedAt?: unknown;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface KnowledgeSourceItem {
  id?: string;
  type: string;
  title: string;
  rawText: string;
  structuredData?: Record<string, unknown> | null;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ZenoLimitsDoc {
  enabled: boolean;
  dailyLimit?: number;
  hourlyPerVisitorLimit?: number;
  dailyPerVisitorLimit?: number;
  pauseMessage?: string;
  pausedAt?: unknown;
  reason?: string;
  updatedAt?: unknown;
}
