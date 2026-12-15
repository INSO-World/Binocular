import * as d3 from 'd3';
import { type KeyboardEvent, useEffect, useMemo, useRef, useState } from 'react';
import type { DataPluginNarrativeSegment } from '../../../../../interfaces/dataPluginInterfaces/dataPluginNarratives.ts';
import { applyFilter, type AuthorSelection, isFilterActive, moduleOptions, type NarrativeFilter } from '../utilities/filter.ts';
import { activityOf, findSegmentOf, formatActors, formatSegmentPeriod, isAbout, maxActivity } from '../utilities/utilities.ts';
import { NarrativeFilterBar } from './narrativeFilterBar.tsx';
import { SegmentDetails } from './segmentDetails.tsx';

const barWidth = 14;
const barGap = 4;
const barAreaHeight = 48;

/**
 * Horizontal, scrollable timeline with one card per segment in chronological order.
 * Segments without events stay visible as narrow cards, so that quiet periods show up in the story.
 * Clicking a segment with events opens its details beside the timeline.
 * The filters above the timeline narrow down the events by type and module, the authors chosen in Binocular's global author list
 * by who caused them. The filter state is kept by the caller, so that it survives a reload of the segments, during which the
 * timeline is not shown.
 */
export const NarrativeTimeline = (props: {
  segments: DataPluginNarrativeSegment[];
  filter: NarrativeFilter;
  authors: AuthorSelection | null;
  onFilterChange: (filter: NarrativeFilter) => void;
}) => {
  const filter = props.filter;
  const [selectedStart, setSelectedStart] = useState<string | null>(null);
  // Commit, issue or build followed from the details, its events are highlighted
  const [focusedEntityKey, setFocusedEntityKey] = useState<string | null>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);

  // Same order and starts as props.segments, only with the events that pass the filter
  const segments = useMemo(() => applyFilter(props.segments, filter, props.authors), [props.segments, filter, props.authors]);
  const filterActive = isFilterActive(filter) || props.authors !== null;

  // A reload or a filter can remove all events of the selected segment, then the selection is gone
  const selectedIndex = segments.findIndex((segment) => segment.start === selectedStart && segment.events.length > 0);
  const selectedSegment = selectedIndex >= 0 ? segments[selectedIndex] : undefined;
  const knownEntityKeys = useMemo(() => new Set(segments.flatMap((segment) => segment.events.map((event) => event.entityKey))), [segments]);

  // One scale for all segments, so that the bars can be compared across the timeline.
  // Square root, so that a few commits or issues stay visible next to hundreds of builds.
  const barHeight = d3
    .scaleSqrt()
    .domain([0, Math.max(1, maxActivity(segments))])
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
    const start = findSegmentOf(segments, entityKey, selectedSegment?.start ?? null);
    if (start !== null) {
      setSelectedStart(start);
      setFocusedEntityKey(entityKey);
    }
  };

  return (
    <div className={'w-full h-full flex flex-col text-xs'}>
      <NarrativeFilterBar
        filter={filter}
        authorsFiltered={props.authors !== null}
        modules={moduleOptions(props.segments, filter.modules)}
        onChange={props.onFilterChange}
      />
      <div className={'flex-1 min-h-0 flex'}>
        <div ref={scrollerRef} className={'flex-1 min-w-0 overflow-x-auto overflow-y-hidden'} data-testid={'narrativeTimelineScroller'}>
          <div className={'relative h-full min-w-max'}>
            {/* The time axis the segments sit on */}
            <div className={'absolute left-0 right-0 top-8 border-t-2 border-base-300'} />
            <ol className={'relative flex h-full gap-3 px-3 pt-2 pb-3'}>
              {segments.map((segment, index) => {
                const totalEventCount = props.segments[index].events.length;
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
                      {isEmpty && totalEventCount > 0 ? (
                        <p>No matching events.</p>
                      ) : filterActive && !isEmpty ? (
                        <>
                          <p>
                            <span className={'font-bold'}>Whole segment:</span> {segment.summary}
                          </p>
                          <p className={'italic'}>
                            {segment.events.length} of {totalEventCount} events shown.
                          </p>
                        </>
                      ) : (
                        <p>{segment.summary}</p>
                      )}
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
            totalEventCount={props.segments[selectedIndex].events.length}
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
