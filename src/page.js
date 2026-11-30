const play = HTMLMediaElement.prototype.play;
HTMLMediaElement.prototype.play = function () {
  if (!this.isConnected) {
    this.hidden = true;
    document.documentElement.append(this);
  }
  return play.apply(this, arguments);
};
