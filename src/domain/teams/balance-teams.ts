import type { PositionCode } from "@prisma/client";

export type TeamCandidate = {
  id: string;
  currentMmr: number;
  preferredPosition: PositionCode | null;
  secondaryPosition: PositionCode | null;
};

export type BalancedTeams<TCandidate extends TeamCandidate = TeamCandidate> = {
  white: TCandidate[];
  black: TCandidate[];
  score: {
    whiteMmr: number;
    blackMmr: number;
    mmrDiff: number;
    whiteCenters: number;
    blackCenters: number;
  };
};

const positions: PositionCode[] = ["PG", "SG", "SF", "PF", "C"];

export function balanceTeams<TCandidate extends TeamCandidate>(
  candidates: TCandidate[]
): BalancedTeams<TCandidate> {
  const sortedCandidates = [...candidates].sort((left, right) => right.currentMmr - left.currentMmr);
  const whiteSize = Math.ceil(sortedCandidates.length / 2);
  const totalMmr = sortedCandidates.reduce((sum, candidate) => sum + candidate.currentMmr, 0);
  const totalCenters = sortedCandidates.filter(isCenter).length;
  let bestSelection = new Set<number>();
  let bestScore = Number.POSITIVE_INFINITY;

  function search(index: number, selected: number[], selectedMmr: number) {
    if (selected.length === whiteSize) {
      evaluate(selected, selectedMmr);
      return;
    }

    if (index >= sortedCandidates.length) {
      return;
    }

    const remainingNeeded = whiteSize - selected.length;
    const remainingAvailable = sortedCandidates.length - index;

    if (remainingAvailable < remainingNeeded) {
      return;
    }

    selected.push(index);
    search(index + 1, selected, selectedMmr + sortedCandidates[index].currentMmr);
    selected.pop();
    search(index + 1, selected, selectedMmr);
  }

  function evaluate(selected: number[], selectedMmr: number) {
    const selectedSet = new Set(selected);
    const white = sortedCandidates.filter((_, index) => selectedSet.has(index));
    const black = sortedCandidates.filter((_, index) => !selectedSet.has(index));
    const whiteCenters = white.filter(isCenter).length;
    const blackCenters = totalCenters - whiteCenters;
    const mmrDiff = Math.abs(selectedMmr - (totalMmr - selectedMmr));
    const centerPenalty = Math.abs(whiteCenters - blackCenters) * 600;
    const positionPenalty = positions.reduce((penalty, position) => {
      const whiteCount = white.filter((candidate) => candidate.preferredPosition === position).length;
      const blackCount = black.filter((candidate) => candidate.preferredPosition === position).length;
      return penalty + Math.abs(whiteCount - blackCount) * (position === "C" ? 240 : 45);
    }, 0);
    const score = mmrDiff + centerPenalty + positionPenalty;

    if (score < bestScore) {
      bestScore = score;
      bestSelection = selectedSet;
    }
  }

  search(0, [], 0);

  const white = sortedCandidates.filter((_, index) => bestSelection.has(index));
  const black = sortedCandidates.filter((_, index) => !bestSelection.has(index));
  const whiteMmr = white.reduce((sum, candidate) => sum + candidate.currentMmr, 0);
  const blackMmr = black.reduce((sum, candidate) => sum + candidate.currentMmr, 0);

  return {
    white,
    black,
    score: {
      whiteMmr,
      blackMmr,
      mmrDiff: Math.abs(whiteMmr - blackMmr),
      whiteCenters: white.filter(isCenter).length,
      blackCenters: black.filter(isCenter).length
    }
  };
}

function isCenter(candidate: TeamCandidate) {
  return candidate.preferredPosition === "C" || candidate.secondaryPosition === "C";
}
