import { createContext, useContext } from 'react';

export const ReviewScoreContext = createContext(null);
export const useReviewScores = () => useContext(ReviewScoreContext);
