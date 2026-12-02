import { useEffect, useRef } from 'react';
import type { DataPluginNarrativeSegment } from '../../../../../interfaces/dataPluginInterfaces/dataPluginNarratives.ts';
import {
  eventTypeStyles,
  formatEntityKey,
  formatEntityRef,
  formatEventTime,
  formatSegmentPeriod,
  isAbout,
} from '../utilities/utilities.ts';

/**
 * Drill-down into one segment: its summary and all of its events that pass the filter, in chronological order.
 * Related commits, issues and builds that are part of the filtered narrative can be followed, even into other segments.
 * Events about the followed entity are highlighted.
 */
export const SegmentDetails = (props: {
  // the segment with the events that pass the filter
  segment: DataPluginNarrativeSegment;
  // number of events of the segment without the filter
  totalEventCount: number;
  // keys of all entities that have an event somewhere in the narrative
  knownEntityKeys: Set<string>;
  focusedEntityKey: string | null;
  onFollow: (entityKey: string) => void;
  onClose: () => void;
}) => {
  const listRef = useRef<HTMLOListElement>(null);

  // Bring the first event about the followed entity into view
  useEffect(() => {
    listRef.current?.querySelector('[data-focused="true"]')?.scrollIntoView?.({ block: 'nearest' });
  }, [props.segment, props.focusedEntityKey]);

  return (
    <section
      className={'w-80 max-w-[50%] shrink-0 h-full flex flex-col border-l border-base-300 bg-base-100'}
      aria-label={'Segment details'}>
      <header className={'flex items-start gap-2 p-2 border-b border-base-300'}>
        <div className={'flex-1'}>
          <h3 className={'font-bold'}>{formatSegmentPeriod(props.segment)}</h3>
          <p>{props.segment.summary}</p>
          {props.segment.events.length < props.totalEventCount && (
            <p className={'italic'}>
              {props.segment.events.length} of {props.totalEventCount} events shown.
            </p>
          )}
        </div>
        <button className={'btn btn-ghost btn-xs'} onClick={props.onClose} aria-label={'Close details'}>
          ✕
        </button>
      </header>
      <ol ref={listRef} className={'flex-1 min-h-0 overflow-y-auto p-2 flex flex-col gap-2'}>
        {props.segment.events.map((event) => {
          const style = eventTypeStyles[event.type];
          const focused = isAbout(event, props.focusedEntityKey);
          return (
            <li
              key={event.id}
              data-testid={'narrativeEvent'}
              data-focused={focused}
              className={'rounded-md border p-2 flex flex-col gap-1 ' + (focused ? 'border-accent bg-accent/10' : 'border-base-300')}>
              <div className={'flex items-center gap-1'}>
                <span className={'inline-block w-2 h-2 rounded-full shrink-0'} style={{ backgroundColor: style.color }} />
                <span className={'font-bold'}>{style.singular}</span>
                <span className={'opacity-70'}>{formatEntityRef(event.entityKey)}</span>
                <span className={'ml-auto opacity-70 whitespace-nowrap'}>{formatEventTime(event.timestamp)}</span>
              </div>
              <div className={'break-words'}>
                {event.webUrl ? (
                  <a className={'link'} href={event.webUrl} target={'_blank'} rel={'noreferrer'}>
                    {event.title}
                  </a>
                ) : (
                  event.title
                )}
              </div>
              <div className={'opacity-70'}>
                {event.actor ?? 'Unknown'}
                {event.modules.length > 0 && ` · ${event.modules.join(', ')}`}
              </div>
              {event.relatedEntityKeys.length > 0 && (
                <div className={'flex flex-wrap items-center gap-1'}>
                  <span>Related:</span>
                  {event.relatedEntityKeys.map((entityKey) =>
                    props.knownEntityKeys.has(entityKey) ? (
                      <button
                        key={entityKey}
                        className={'badge badge-outline badge-sm cursor-pointer'}
                        onClick={() => props.onFollow(entityKey)}>
                        {formatEntityKey(entityKey)}
                      </button>
                    ) : (
                      // Not part of the narrative, e.g. outside the selected period or filtered out, so there is nothing to follow
                      <span key={entityKey} className={'badge badge-ghost badge-sm'} title={'Not in the selected period or filter'}>
                        {formatEntityKey(entityKey)}
                      </span>
                    ),
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
};
