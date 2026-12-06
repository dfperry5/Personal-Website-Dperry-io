import { Injectable } from '@angular/core';
import { marked } from 'marked';

@Injectable({
  providedIn: 'root',
})
export class MarkdownService {
  constructor() {
    marked.setOptions({
      gfm: true,
      breaks: true,
    });
  }

  /**
   * Parses Markdown to HTML. Angular's `[innerHTML]` binding applies built-in
   * DomSanitizer HTML sanitization automatically when bound as a plain string.
   */
  toHtml(markdown: string | undefined | null): string {
    if (!markdown || !markdown.trim()) {
      return '';
    }
    const parsed = marked.parse(markdown, { async: false });
    return typeof parsed === 'string' ? parsed : '';
  }
}
