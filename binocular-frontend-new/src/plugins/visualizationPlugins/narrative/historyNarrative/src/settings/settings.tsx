import type { DataPluginNarrativeGranularity } from '../../../../../interfaces/dataPluginInterfaces/dataPluginNarratives.ts';

export interface NarrativeSettings {
  granularity: DataPluginNarrativeGranularity;
}

interface Props {
  settings: NarrativeSettings;
  setSettings: (newSettings: NarrativeSettings) => void;
}

export const Settings = ({ settings, setSettings }: Props) => (
  <>
    <div>
      <label className="label cursor-pointer flex w-full justify-between items-center mt-0.5">
        <span className="label-text">Segment by:</span>
        <select
          className={'select select-bordered select-xs w-24'}
          defaultValue={settings.granularity}
          onChange={(e) => setSettings({ ...settings, granularity: e.target.value as NarrativeSettings['granularity'] })}>
          <option value={'MONTH'}>Month</option>
          <option value={'WEEK'}>Week</option>
        </select>
      </label>
    </div>
  </>
);
