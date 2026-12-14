import React from 'react';

import Icon from '../../../components/icon';
import styles from './fileTreeEvolution.module.scss';
import type { CommitWithFileChanges } from '../../../../../interfaces/dataPluginInterfaces/dataPluginCommits';

interface CommitSliderProps {
  commits: CommitWithFileChanges[];
  selectedCommit: number;
  playing: boolean;
  onTogglePlay: () => void;
  onSelectedCommitChange: (commit: number) => void;
}

export default class CommitSlider extends React.Component<CommitSliderProps> {
  changeCommit(commit: string) {
    this.props.onSelectedCommitChange(Number.parseInt(commit));
  }

  render() {
    const commits = this.props.commits;
    const selectedCommit = this.props.selectedCommit;
    return (
      <div className={styles.commitSlider}>
        <label htmlFor="commits">Commits: {commits.length > 0 ? `${selectedCommit + 1} / ${commits.length}` : ''}</label>
        <div className={styles.sliderRow}>
          <button
            className="button is-small"
            title={this.props.playing ? 'Pause' : 'Play'}
            disabled={commits.length === 0}
            onClick={() => this.props.onTogglePlay()}>
            {/* key forces a remount: Font Awesome replaces the <i> with an SVG, so a class change alone would not update it */}
            <Icon key={this.props.playing ? 'pause' : 'play'} name={this.props.playing ? 'pause' : 'play'} />
          </button>
          <input
            id="commits"
            type="range"
            min="0"
            max={Math.max(0, commits.length - 1)}
            value={selectedCommit}
            onChange={(e) => this.changeCommit(e.target.value)}></input>
        </div>
        <span>{commits.length > selectedCommit ? commits[selectedCommit].message : ''}</span>
      </div>
    );
  }
}
