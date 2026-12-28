import { isShown } from "@scholarkit/features";

/**
 * Whether to show the questions and drills that our engines check, such as automata, truth
 * tables and proofs. The server asks no such questions of anyone else.
 */
export const hasWorked = isShown("worked-questions");
