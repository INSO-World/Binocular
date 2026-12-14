import React from 'react';

import Sunburst from './sunburst';
import CommitSlider from './commitSlider';
import styles from './fileTreeEvolution.module.scss';
import type { FileTreeNode } from '../utilities/fileTree';
import type { CommitWithFileChanges } from '../../../../../interfaces/dataPluginInterfaces/dataPluginCommits';

// Time per commit during playback; also used as the arc transition duration.
const MS_PER_COMMIT = 500;

interface FileTreeEvolutionProps {
  /** One complete file tree per commit, oldest first. Not set until the data is loaded. */
  fileTreeHistory?: FileTreeNode[];
  commits?: CommitWithFileChanges[];
  /** Number of each contributor by git signature, starting at 1. */
  contributors?: Map<string, number>;
}

interface FileTreeEvolutionState {
  selectedCommit: number;
  playing: boolean;
}

export default class FileTreeEvolution extends React.Component<FileTreeEvolutionProps, FileTreeEvolutionState> {
  playbackTimer?: ReturnType<typeof setInterval> | null;

  constructor(props: FileTreeEvolutionProps) {
    super(props);
    this.state = { selectedCommit: 0, playing: false };
  }

  componentWillUnmount() {
    this.stopPlayback();
  }

  changeSelectedCommit(commit: number) {
    // Manually moving the slider pauses playback.
    this.stopPlayback();
    this.setState({
      selectedCommit: commit,
    });
  }

  togglePlay() {
    if (this.state.playing) {
      this.stopPlayback();
      return;
    }
    const commitCount = (this.props.commits || []).length;
    if (commitCount === 0) {
      return;
    }
    // Restart from the beginning when playback is started at the last commit.
    if (this.state.selectedCommit >= commitCount - 1) {
      this.setState({ selectedCommit: 0 });
    }
    this.setState({ playing: true });
    this.playbackTimer = setInterval(() => this.stepForward(), MS_PER_COMMIT);
  }

  stepForward() {
    const commitCount = (this.props.commits || []).length;
    if (this.state.selectedCommit >= commitCount - 1) {
      this.stopPlayback();
      return;
    }
    this.setState((state) => ({ selectedCommit: state.selectedCommit + 1 }));
  }

  stopPlayback() {
    if (this.playbackTimer) {
      clearInterval(this.playbackTimer);
      this.playbackTimer = null;
    }
    if (this.state.playing) {
      this.setState({ playing: false });
    }
  }

  render() {
    return (
      <div>
        <div className={styles.mainContainer}>
          <CommitSlider
            commits={this.props.commits || []}
            selectedCommit={this.state.selectedCommit}
            playing={this.state.playing}
            onTogglePlay={() => this.togglePlay()}
            onSelectedCommitChange={(commit) => this.changeSelectedCommit(commit)}
          />
          <Sunburst
            fileTreeHistory={this.props.fileTreeHistory}
            selectedCommit={this.state.selectedCommit}
            animationDuration={MS_PER_COMMIT}
            contributors={this.props.contributors}
          />
        </div>
      </div>
    );
  }
}
