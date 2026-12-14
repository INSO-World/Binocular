import React from 'react';

import { Icon } from '../../../../../../components/icon';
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
        <span>Commits: {commits.length > 0 ? `${selectedCommit + 1} / ${commits.length}` : ''}</span>
        <div className={styles.sliderRow}>
          <button
            className="btn btn-sm"
            title={this.props.playing ? 'Pause' : 'Play'}
            disabled={commits.length === 0}
            onClick={() => this.props.onTogglePlay()}>
            <Icon name={this.props.playing ? 'pause' : 'play'} />
          </button>
          <input
            aria-label="Selected commit"
            className="range range-primary range-xs"
            type="range"
            min="0"
            max={Math.max(0, commits.length - 1)}
            value={selectedCommit}
            onChange={(e) => this.changeCommit(e.target.value)}></input>
        </div>
        <span className={styles.singleLine}>{commits.length > selectedCommit ? commits[selectedCommit].message : ''}</span>
      </div>
    );
  }
}
