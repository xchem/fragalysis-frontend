// Moorhen must execute in the card's window, including its own Webpack runtime.
module.exports = {
  import: ['./js/publicPath', './js/components/moorhenView/card/frameEntry'],
  library: { name: 'FragalysisReviewCard', type: 'window' }
};
