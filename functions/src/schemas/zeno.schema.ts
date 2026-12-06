import { z } from 'genkit';

export const ProjectCardWidgetSchema = z.object({
  type: z.literal('project_card'),
  data: z.object({
    slug: z.string(),
    title: z.string(),
    summary: z.string(),
    techStack: z.array(z.string()),
    year: z.number(),
    repoUrl: z.string().optional(),
    liveUrl: z.string().optional(),
  }),
});

export const TripCardWidgetSchema = z.object({
  type: z.literal('trip_card'),
  data: z.object({
    slug: z.string(),
    title: z.string(),
    location: z.string(),
    dates: z.string(),
    excerpt: z.string(),
    coverImageUrl: z.string().optional(),
  }),
});

export const TripMapWidgetSchema = z.object({
  type: z.literal('trip_map'),
  data: z.object({
    title: z.string(),
    pins: z.array(
      z.object({
        label: z.string(),
        country: z.string(),
        lat: z.number(),
        lng: z.number(),
        postSlug: z.string().optional(),
        highlight: z.string(),
      })
    ),
  }),
});

export const PhotoCarouselWidgetSchema = z.object({
  type: z.literal('photo_carousel'),
  data: z.object({
    title: z.string(),
    photos: z.array(
      z.object({
        url: z.string(),
        caption: z.string(),
        location: z.string().optional(),
      })
    ),
  }),
});

export const CareerTimelineWidgetSchema = z.object({
  type: z.literal('career_timeline'),
  data: z.object({
    title: z.string(),
    items: z.array(
      z.object({
        period: z.string(),
        role: z.string(),
        organization: z.string(),
        highlights: z.array(z.string()),
      })
    ),
  }),
});

export const SkillsChartWidgetSchema = z.object({
  type: z.literal('skills_chart'),
  data: z.object({
    title: z.string(),
    metricLabel: z.string(),
    bars: z.array(
      z.object({
        label: z.string(),
        value: z.number().min(0).max(100),
        category: z.string().optional(),
      })
    ),
  }),
});

export const ComparisonTableWidgetSchema = z.object({
  type: z.literal('comparison_table'),
  data: z.object({
    title: z.string(),
    columns: z.array(z.string()),
    rows: z.array(z.array(z.string())),
  }),
});

export const ZenoWidgetBlockSchema = z.discriminatedUnion('type', [
  ProjectCardWidgetSchema,
  TripCardWidgetSchema,
  TripMapWidgetSchema,
  PhotoCarouselWidgetSchema,
  CareerTimelineWidgetSchema,
  SkillsChartWidgetSchema,
  ComparisonTableWidgetSchema,
]);

export const ZenoCitationSourceTypeSchema = z.enum([
  'project',
  'trip',
  'life',
  'linkedin',
  'persona',
]);

export const ZenoCitationSchema = z.object({
  title: z.string(),
  sourceType: ZenoCitationSourceTypeSchema,
  slug: z.string().optional(),
});

export const ZenoResponseSchema = z.object({
  messageId: z.string(),
  replyMarkdown: z.string(),
  widgets: z.array(ZenoWidgetBlockSchema),
  suggestedFollowUps: z.array(z.string()),
  citations: z.array(ZenoCitationSchema),
});

export const ZenoModelOutputSchema = ZenoResponseSchema.omit({ messageId: true });

export const ZenoChatTurnSchema = z.object({
  role: z.enum(['user', 'assistant']),
  content: z.string().min(1).max(4000),
});

export const AskZenoInputSchema = z.object({
  message: z.string().trim().min(1).max(2000),
  history: z.array(ZenoChatTurnSchema).max(20).optional().default([]),
});

export const IngestLinkedInInputSchema = z
  .object({
    pdfBase64: z.string().min(1).max(15_000_000).optional(),
    rawText: z.string().min(1).max(500_000).optional(),
    title: z.string().trim().min(1).max(200).optional(),
  })
  .refine((data) => Boolean(data.pdfBase64 || data.rawText), {
    message: 'Either pdfBase64 or rawText must be provided.',
  });

export const LinkedInStructuredDataSchema = z.object({
  summary: z.string().optional(),
  roles: z.array(
    z.object({
      period: z.string(),
      role: z.string(),
      organization: z.string(),
      location: z.string().optional(),
      highlights: z.array(z.string()),
    })
  ),
  skills: z.array(
    z.object({
      name: z.string(),
      category: z.string().optional(),
      proficiency: z.number().min(0).max(100).optional(),
    })
  ),
  education: z
    .array(
      z.object({
        institution: z.string(),
        degree: z.string().optional(),
        period: z.string().optional(),
      })
    )
    .optional(),
});

export const LinkedInExtractionOutputSchema = z.object({
  rawText: z.string(),
  structuredData: LinkedInStructuredDataSchema,
});

export type ZenoWidgetBlock = z.infer<typeof ZenoWidgetBlockSchema>;
export type ZenoCitation = z.infer<typeof ZenoCitationSchema>;
export type ZenoCitationSourceType = z.infer<typeof ZenoCitationSourceTypeSchema>;
export type ZenoResponse = z.infer<typeof ZenoResponseSchema>;
export type ZenoModelOutput = z.infer<typeof ZenoModelOutputSchema>;
export type ZenoChatTurn = z.infer<typeof ZenoChatTurnSchema>;
export type AskZenoInput = z.infer<typeof AskZenoInputSchema>;
export type IngestLinkedInInput = z.infer<typeof IngestLinkedInInputSchema>;
export type LinkedInStructuredData = z.infer<typeof LinkedInStructuredDataSchema>;
