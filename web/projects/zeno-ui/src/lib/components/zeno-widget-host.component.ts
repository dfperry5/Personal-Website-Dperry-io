import { Component, EventEmitter, Input, Output } from '@angular/core';
import type { ZenoNavigationEvent, ZenoWidgetBlock } from '../models/zeno.models';
import { ZenoCareerTimelineComponent } from '../widgets/zeno-career-timeline.component';
import { ZenoComparisonTableComponent } from '../widgets/zeno-comparison-table.component';
import { ZenoPhotoCarouselComponent } from '../widgets/zeno-photo-carousel.component';
import { ZenoProjectCardComponent } from '../widgets/zeno-project-card.component';
import { ZenoSkillsChartComponent } from '../widgets/zeno-skills-chart.component';
import { ZenoTripCardComponent } from '../widgets/zeno-trip-card.component';
import { ZenoTripMapComponent } from '../widgets/zeno-trip-map.component';

@Component({
  selector: 'lib-zeno-widget-host',
  standalone: true,
  imports: [
    ZenoProjectCardComponent,
    ZenoTripCardComponent,
    ZenoTripMapComponent,
    ZenoPhotoCarouselComponent,
    ZenoCareerTimelineComponent,
    ZenoSkillsChartComponent,
    ZenoComparisonTableComponent,
  ],
  template: `
    @switch (widget.type) {
      @case ('project_card') {
        <lib-zeno-project-card
          [data]="widget.data"
          (navigateToContent)="navigateToContent.emit($event)"
        />
      }
      @case ('trip_card') {
        <lib-zeno-trip-card
          [data]="widget.data"
          (navigateToContent)="navigateToContent.emit($event)"
        />
      }
      @case ('trip_map') {
        <lib-zeno-trip-map
          [data]="widget.data"
          (navigateToContent)="navigateToContent.emit($event)"
        />
      }
      @case ('photo_carousel') {
        <lib-zeno-photo-carousel [data]="widget.data" />
      }
      @case ('career_timeline') {
        <lib-zeno-career-timeline [data]="widget.data" />
      }
      @case ('skills_chart') {
        <lib-zeno-skills-chart [data]="widget.data" />
      }
      @case ('comparison_table') {
        <lib-zeno-comparison-table [data]="widget.data" />
      }
    }
  `,
})
export class ZenoWidgetHostComponent {
  @Input({ required: true }) widget!: ZenoWidgetBlock;
  @Output() navigateToContent = new EventEmitter<ZenoNavigationEvent>();
}
