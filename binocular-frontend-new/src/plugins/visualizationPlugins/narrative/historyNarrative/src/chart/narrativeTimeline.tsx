import * as d3 from 'd3';
import type { DataPluginNarrativeSegment } from '../../../../../interfaces/dataPluginInterfaces/dataPluginNarratives.ts';
import { activityOf, eventTypeStyles, formatActors, formatSegmentPeriod, maxActivity } from '../utilities/utilities.ts';

const barWidth = 14;
const barGap = 4;
const barAreaHeight = 48;

/**
 * Horizontal, scrollable timeline with one card per segment in chronological order.
 * Segments without events stay visible as narrow cards, so that quiet periods show up in the story.
 */
export const NarrativeTimeline = (props: { segments: DataPluginNarrativeSegment[] }) => {
  // One scale for all segments, so that the bars can be compared across the timeline
  const barHeight = d3
    .scaleLinear()
    .domain([0, Math.max(1, maxActivity(props.segments))])
    .range([0, barAreaHeight]);

  return (
    <div className={'w-full h-full flex flex-col text-xs'}>
      <ul className={'flex flex-wrap gap-x-3 gap-y-1 px-2 pt-1'} aria-label={'Legend'}>
        {Object.entries(eventTypeStyles).map(([type, style]) => (
          <li key={type} className={'flex items-center gap-1'}>
            <span className={'inline-block w-3 h-3 rounded-sm'} style={{ backgroundColor: style.color }} />
            {style.label}
          </li>
        ))}
      </ul>
      <div className={'flex-1 min-h-0 overflow-x-auto overflow-y-hidden'} data-testid={'narrativeTimelineScroller'}>
        <div className={'relative h-full min-w-max'}>
          {/* The time axis the segments sit on */}
          <div className={'absolute left-0 right-0 top-8 border-t-2 border-base-300'} />
          <ol className={'relative flex h-full gap-3 px-3 pt-2 pb-3'}>
            {props.segments.map((segment) => {
              const isEmpty = segment.events.length === 0;
              const actors = formatActors(segment.actors);
              return (
                <li
                  key={segment.start}
                  className={'relative flex flex-col h-full ' + (isEmpty ? 'w-28 opacity-60' : 'w-56')}
                  data-testid={'narrativeSegment'}>
                  <span className={'font-bold whitespace-nowrap h-4'}>{formatSegmentPeriod(segment)}</span>
                  <span className={'w-3 h-3 my-1 rounded-full border-2 border-base-300 ' + (isEmpty ? 'bg-base-100' : 'bg-accent')} />
                  <div className={'flex-1 min-h-0 overflow-y-auto rounded-md border border-base-300 bg-base-100 p-2 flex flex-col gap-2'}>
                    {!isEmpty && (
                      <svg
                        width={activityOf(segment).length * (barWidth + barGap)}
                        height={barAreaHeight}
                        role={'img'}
                        aria-label={'Activity'}
                        className={'shrink-0'}>
                        {activityOf(segment).map((activity, index) => (
                          <rect
                            key={activity.type}
                            x={index * (barWidth + barGap)}
                            y={barAreaHeight - barHeight(activity.count)}
                            width={barWidth}
                            height={barHeight(activity.count)}
                            fill={activity.color}>
                            <title>{`${activity.count} ${activity.label.toLowerCase()}`}</title>
                          </rect>
                        ))}
                      </svg>
                    )}
                    <p>{segment.summary}</p>
                    {segment.topModule && (
                      <p>
                        <span className={'font-bold'}>Top module:</span> {segment.topModule}
                      </p>
                    )}
                    {actors && (
                      <p>
                        <span className={'font-bold'}>Most active:</span> {actors}
                      </p>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </div>
  );
};
