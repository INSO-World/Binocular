import type {
  DataPluginNarrativeEvent,
  DataPluginNarrativeEventType,
  DataPluginNarrativeSegment,
} from '../../../../../interfaces/dataPluginInterfaces/dataPluginNarratives.ts';
import { eventTypeStyles } from './utilities.ts';

/**
 * Which events of the narrative are shown. Within a dimension any value matches, the dimensions must all match.
 */
export interface NarrativeFilter {
  /** event types to show, all of them by default */
  types: DataPluginNarrativeEventType[];
  /** actors whose events are shown, everyone if empty */
  persons: string[];
  /** modules whose events are shown, all if empty */
  modules: string[];
}

export const allEventTypes = Object.keys(eventTypeStyles) as DataPluginNarrativeEventType[];

export const noFilter: NarrativeFilter = { types: allEventTypes, persons: [], modules: [] };

export interface FilterOption {
  value: string;
  /** number of events in the whole narrative */
  count: number;
}

/**
 * Whether the filter hides any event.
 */
export function isFilterActive(filter: NarrativeFilter): boolean {
  return filter.types.length < allEventTypes.length || filter.persons.length > 0 || filter.modules.length > 0;
}

/**
 * Whether an event passes the filter. Events without an actor fail a person filter, events without modules a module filter.
 */
export function matchesFilter(event: DataPluginNarrativeEvent, filter: NarrativeFilter): boolean {
  return (
    filter.types.includes(event.type) &&
    (filter.persons.length === 0 || (event.actor !== null && filter.persons.includes(event.actor))) &&
    (filter.modules.length === 0 || event.modules.some((module) => filter.modules.includes(module)))
  );
}

/**
 * Keeps only the events that pass the filter and derives key figures, actors and top module from them again,
 * the same way the backend does. The summary stays the one of the whole segment, as it is written by the backend.
 * Segments are kept even if no event passes, so that the timeline does not change its shape.
 * Without an active filter the segments are returned as they are.
 */
export function applyFilter(segments: DataPluginNarrativeSegment[], filter: NarrativeFilter): DataPluginNarrativeSegment[] {
  if (!isFilterActive(filter)) {
    return segments;
  }
  return segments.map((segment) => {
    const events = segment.events.filter((event) => matchesFilter(event, filter));
    const count = (type: DataPluginNarrativeEventType) => events.filter((event) => event.type === type).length;
    return {
      ...segment,
      events,
      actors: mostFrequentFirst(events.flatMap((event) => (event.actor === null ? [] : [event.actor]))),
      // Like the backend, only commits and merges decide the top module
      topModule: mostFrequentFirst(events.filter((event) => event.source === 'VCS').flatMap((event) => event.modules))[0] ?? null,
      commitCount: count('COMMIT'),
      mergeCount: count('MERGE'),
      issuesOpened: count('ISSUE_OPENED'),
      issuesClosed: count('ISSUE_CLOSED'),
      buildsSucceeded: count('BUILD_SUCCEEDED'),
      buildsFailed: count('BUILD_FAILED'),
    };
  });
}

/**
 * Everyone who caused an event in the narrative, alphabetically, with their number of events.
 * Selected persons that are no longer part of the narrative are kept with 0 events, so that they can be deselected.
 */
export function personOptions(segments: DataPluginNarrativeSegment[], selected: string[]): FilterOption[] {
  return optionsOf(
    segments.flatMap((segment) => segment.events.flatMap((event) => (event.actor === null ? [] : [event.actor]))),
    selected,
  );
}

/**
 * All modules touched by an event of the narrative, alphabetically, with their number of events.
 * Selected modules that are no longer part of the narrative are kept with 0 events, so that they can be deselected.
 */
export function moduleOptions(segments: DataPluginNarrativeSegment[], selected: string[]): FilterOption[] {
  return optionsOf(
    segments.flatMap((segment) => segment.events.flatMap((event) => event.modules)),
    selected,
  );
}

function optionsOf(values: string[], selected: string[]): FilterOption[] {
  const counts = countsOf(values);
  selected.forEach((value) => counts.set(value, counts.get(value) ?? 0));
  return [...counts.entries()]
    .map(([value, count]) => ({ value, count }))
    .sort((a, b) => a.value.localeCompare(b.value, 'en', { sensitivity: 'base' }));
}

// Most frequent first, alphabetically by code point on a tie, as the backend orders them
function mostFrequentFirst(values: string[]): string[] {
  return [...countsOf(values).entries()]
    .sort(([a, countA], [b, countB]) => countB - countA || (a < b ? -1 : a > b ? 1 : 0))
    .map(([value]) => value);
}

function countsOf(values: string[]): Map<string, number> {
  const counts = new Map<string, number>();
  values.forEach((value) => counts.set(value, (counts.get(value) ?? 0) + 1));
  return counts;
}
