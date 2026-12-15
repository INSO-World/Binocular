import type { DataPluginNarrativeEventType } from '../../../../../interfaces/dataPluginInterfaces/dataPluginNarratives.ts';
import { type FilterOption, isFilterActive, type NarrativeFilter, noFilter } from '../utilities/filter.ts';
import { eventTypeStyles } from '../utilities/utilities.ts';

/**
 * Filters of the narrative: the legend doubles as switch for the event types, a dropdown chooses modules.
 * Authors are chosen in Binocular's global author list; the bar only says when they narrow down the events.
 */
export const NarrativeFilterBar = (props: {
  filter: NarrativeFilter;
  authorsFiltered: boolean;
  modules: FilterOption[];
  onChange: (filter: NarrativeFilter) => void;
}) => {
  const toggleType = (type: DataPluginNarrativeEventType) =>
    props.onChange({
      ...props.filter,
      types: props.filter.types.includes(type) ? props.filter.types.filter((t) => t !== type) : [...props.filter.types, type],
    });

  return (
    <div className={'flex flex-wrap items-center gap-x-3 gap-y-1 px-2 pt-1'}>
      {/* Dropdown first, so that its list opens into the tile and not over its right edge */}
      <FilterDropdown
        label={'Modules'}
        options={props.modules}
        selected={props.filter.modules}
        onChange={(modules) => props.onChange({ ...props.filter, modules })}
      />
      {props.authorsFiltered && (
        <span className={'badge badge-accent badge-sm'} title={'Only events of the authors chosen in the Authors tab are shown'}>
          Authors filtered
        </span>
      )}
      {isFilterActive(props.filter) && (
        <button className={'btn btn-ghost btn-xs'} onClick={() => props.onChange(noFilter)}>
          Reset filters
        </button>
      )}
      <ul className={'flex flex-wrap gap-x-3 gap-y-1'} aria-label={'Legend'}>
        {Object.entries(eventTypeStyles).map(([type, style]) => {
          const shown = props.filter.types.includes(type as DataPluginNarrativeEventType);
          return (
            <li key={type}>
              <button
                className={'flex items-center gap-1 cursor-pointer ' + (shown ? '' : 'opacity-40 line-through')}
                aria-pressed={shown}
                title={shown ? 'Hide these events' : 'Show these events'}
                onClick={() => toggleType(type as DataPluginNarrativeEventType)}>
                <span className={'inline-block w-3 h-3 rounded-sm'} style={{ backgroundColor: style.color }} />
                {style.label}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
};

/**
 * Dropdown with one checkbox per option. Nothing selected means that the dimension is not filtered.
 */
const FilterDropdown = (props: { label: string; options: FilterOption[]; selected: string[]; onChange: (selected: string[]) => void }) => (
  <div className={'dropdown'}>
    <div tabIndex={0} role={'button'} className={'btn btn-xs ' + (props.selected.length > 0 ? 'btn-accent' : '')}>
      {props.label}
      {props.selected.length > 0 && ` (${props.selected.length})`}
    </div>
    <ul
      tabIndex={-1}
      className={'dropdown-content w-64 max-h-60 overflow-y-auto rounded-box bg-base-100 p-2 shadow-sm space-y-1'}
      aria-label={props.label}>
      {props.options.map((option) => (
        <li key={option.value}>
          <label className={'flex items-center gap-2 cursor-pointer'}>
            <input
              type={'checkbox'}
              className={'checkbox checkbox-xs'}
              checked={props.selected.includes(option.value)}
              onChange={() =>
                props.onChange(
                  props.selected.includes(option.value)
                    ? props.selected.filter((value) => value !== option.value)
                    : [...props.selected, option.value],
                )
              }
            />
            <span className={'flex-1 break-all'}>{option.value}</span>
            <span className={'opacity-70'}>{option.count}</span>
          </label>
        </li>
      ))}
    </ul>
  </div>
);
