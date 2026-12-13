'use strict';

import React from 'react';

import _ from 'lodash';

import Sunburst from './Sunburst';
import CommitSlider from './CommitSlider';
import styles from '../styles.scss';

// Time per commit during playback; also used as the arc transition duration.
const MS_PER_COMMIT = 500;

export default class FileTreeEvolution extends React.Component {
  constructor(props) {
    super(props);
    this.state = { selectedCommit: 0, playing: false };
  }

  componentWillUnmount() {
    this.stopPlayback();
  }

  componentWillReceiveProps(nextProps) {
    this.setState({
      fileTreeHistory: nextProps.fileTreeHistory,
      commits: nextProps.commits,
      contributors: nextProps.contributors,
    });
  }

  changeSelectedCommit(commit) {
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
