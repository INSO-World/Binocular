import * as d3 from 'd3';
import { type KeyboardEvent, useEffect, useMemo, useRef, useState } from 'react';
import type { DataPluginNarrativeSegment } from '../../../../../interfaces/dataPluginInterfaces/dataPluginNarratives.ts';
import {
  activityOf,
  eventTypeStyles,
  findSegmentOf,
  formatActors,
  formatSegmentPeriod,
  isAbout,
  maxActivity,
} from '../utilities/utilities.ts';
import { SegmentDetails } from './segmentDetails.tsx';

const barWidth = 14;
const barGap = 4;
const barAreaHeight = 48;

/**
 * Horizontal, scrollable timeline with one card per segment in chronological order.
 * Segments without events stay visible as narrow cards, so that quiet periods show up in the story.
 * Clicking a segment with events opens its details beside the timeline.
 */
export const NarrativeTimeline = (props: { segments: DataPluginNarrativeSegment[] }) => {
  const [selectedStart, setSelectedStart] = useState<string | null>(null);
  // Commit, issue or build followed from the details, its events are highlighted
  const [focusedEntityKey, setFocusedEntityKey] = useState<string | null>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);

  // A reload can cut the narrative differently, then the selection is gone with its segment
  const selectedSegment = props.segments.find((segment) => segment.start === selectedStart && segment.events.length > 0);
  const knownEntityKeys = useMemo(
    () => new Set(props.segments.flatMap((segment) => segment.events.map((event) => event.entityKey))),
    [props.segments],
  );

  // One scale for all segments, so that the bars can be compared across the timeline.
  // Square root, so that a few commits or issues stay visible next to hundreds of builds.
  const barHeight = d3
    .scaleSqrt()
    .domain([0, Math.max(1, maxActivity(props.segments))])
    .range([0, barAreaHeight]);

  // Bring the selected segment into view, e.g. after following an entity into another segment
  useEffect(() => {
    scrollerRef.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView?.({ inline: 'nearest', block: 'nearest' });
  }, [selectedStart]);

  const toggle = (segment: DataPluginNarrativeSegment) => {
    setSelectedStart(segment.start === selectedSegment?.start ? null : segment.start);
    setFocusedEntityKey(null);
  };

  const follow = (entityKey: string) => {
    const start = findSegmentOf(props.segments, entityKey, selectedSegment?.start ?? null);
    if (start !== null) {
      setSelectedStart(start);
      setFocusedEntityKey(entityKey);
    }
  };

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
      <div className={'flex-1 min-h-0 flex'}>
        <div ref={scrollerRef} className={'flex-1 min-w-0 overflow-x-auto overflow-y-hidden'} data-testid={'narrativeTimelineScroller'}>
          <div className={'relative h-full min-w-max'}>
            {/* The time axis the segments sit on */}
            <div className={'absolute left-0 right-0 top-8 border-t-2 border-base-300'} />
            <ol className={'relative flex h-full gap-3 px-3 pt-2 pb-3'}>
              {props.segments.map((segment) => {
                const isEmpty = segment.events.length === 0;
                const isSelected = segment.start === selectedSegment?.start;
                const tellsAboutFocused = segment.events.some((event) => isAbout(event, focusedEntityKey));
                const actors = formatActors(segment.actors);
                return (
                  <li
                    key={segment.start}
                    className={'relative flex flex-col h-full ' + (isEmpty ? 'w-28 opacity-60' : 'w-56 cursor-pointer')}
                    data-testid={'narrativeSegment'}
                    {...(!isEmpty && {
                      role: 'button',
                      tabIndex: 0,
                      'aria-pressed': isSelected,
                      onClick: () => toggle(segment),
                      onKeyDown: (e: KeyboardEvent) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          toggle(segment);
                        }
                      },
                    })}>
                    <span className={'font-bold whitespace-nowrap h-4'}>{formatSegmentPeriod(segment)}</span>
                    <span className={'w-3 h-3 my-1 rounded-full border-2 border-base-300 ' + (isEmpty ? 'bg-base-100' : 'bg-accent')} />
                    <div
                      className={
                        'flex-1 min-h-0 overflow-y-auto rounded-md border bg-base-100 p-2 flex flex-col gap-2 ' +
                        (isSelected ? 'border-accent border-2' : 'border-base-300') +
                        (tellsAboutFocused ? ' ring-2 ring-accent/40' : '')
                      }>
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
        {selectedSegment && (
          <SegmentDetails
            segment={selectedSegment}
            knownEntityKeys={knownEntityKeys}
            focusedEntityKey={focusedEntityKey}
            onFollow={follow}
            onClose={() => toggle(selectedSegment)}
          />
        )}
      </div>
    </div>
  );
};
