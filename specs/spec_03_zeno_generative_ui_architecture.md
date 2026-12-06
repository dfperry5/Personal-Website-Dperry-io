# Spec 03: Zeno Conversational Generative UI Architecture

## 1. Concept
Zeno is Dylan's digital twin, built once in the shared Angular library (`web/projects/zeno-ui`) and rendered in **two surfaces**:
1. **Slide-Over Drawer** inside `dperry.io` (`mode="drawer"`).
2. **Standalone Zeno-Only PWA** at `zeno.dperry.io` (`mode="fullscreen"`).

Instead of returning a flat blob of Markdown, the backend returns a **strictly typed `ZenoResponse` payload** containing conversational text PLUS an ordered array of **UI Widget Blocks** (`widgets[]`). The shared `ZenoWidgetHostComponent` maps each `widget.type` to a dedicated, interactive **Angular Standalone Component** rendered directly inside the chat message bubble.

## 2. Shared TypeScript / Zod Contract
Both `functions/src/schemas/zeno.schema.ts` and `web/projects/zeno-ui/src/lib/models/zeno.models.ts` MUST share this exact contract:

```typescript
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
          value: number; // 0-100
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

export interface ZenoResponse {
  messageId: string;
  replyMarkdown: string;
  widgets: ZenoWidgetBlock[];
  suggestedFollowUps: string[];
  citations: Array<{
    title: string;
    sourceType: 'project' | 'trip' | 'life' | 'linkedin' | 'persona';
    slug?: string;
  }>;
}
```

## 3. Shared Angular Components (`web/projects/zeno-ui`)
- **`ZenoChatCoreComponent`:** Accepts `@Input() mode: 'drawer' | 'fullscreen' = 'drawer'` and `@Output() navigateToContent = new EventEmitter<{ type: 'project' | 'journal'; slug: string }>()`.
  - In `dperry.io` (`drawer`), `navigateToContent` routes the background Angular Router (`/projects/:slug` or `/journal/:slug`) while keeping the drawer open.
  - In `zeno.dperry.io` (`fullscreen`), `navigateToContent` opens `https://dperry.io/projects/:slug` or `https://dperry.io/journal/:slug` in a new tab.
- **`ZenoWidgetHostComponent`:** Uses `@switch (widget.type)` to instantiate the exact interactive Angular component:
  1. `ZenoProjectCardComponent` — Clickable card with tech badges & GitHub link.
  2. `ZenoTripCardComponent` — Editorial thumbnail card with location & dates.
  3. `ZenoTripMapComponent` — Interactive Leaflet / SVG map plotting `pins[]` in Forest Green `#52B788`; clicking a pin shows the trip highlight and links to the journal post.
  4. `ZenoPhotoCarouselComponent` — Swipeable/button-navigated photo gallery with captions and full-screen lightbox toggle.
  5. `ZenoCareerTimelineComponent` — Vertical milestone timeline styled with `#52B788` nodes and expandable highlights.
  6. `ZenoSkillsChartComponent` — Animated horizontal bar chart styled with the Forest Green palette.
  7. `ZenoComparisonTableComponent` — Responsive, horizontally scrollable styled data table.

## 4. UX, Handoff & Persistence
- **Prompt Chips:** When opened with an empty thread, show 4 starter chips (*"Show me Dylan's best engineering projects"*, *"Map out his favorite trips"*, *"Walk me through his career timeline"*, *"Compare his top skills"*).
- **Optimistic UI & Skeletons:** Show user message immediately and a subtle pulsing Forest Green thinking indicator (`Zeno is searching Dylan's notes...`).
- **Drawer → New Tab Handoff:** Clicking **"Open in Zeno (`↗`)"** in the `dperry.io` drawer writes the current message array to `zeno_sessions/{sessionId}` and opens `https://zeno.dperry.io/?s={sessionId}`.
- **Error Handling:** Gracefully handle rate-limit (`429`), App Check errors, and the billing kill-switch pause state with friendly inline messages.