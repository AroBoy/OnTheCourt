export type LevelDefinition = {
  level: number;
  name: string;
  minXp: number;
};

const fallbackLevels: LevelDefinition[] = [
  { level: 1, name: "Rookie", minXp: 0 },
  { level: 5, name: "Bench Player", minXp: 500 },
  { level: 10, name: "Rotation Player", minXp: 1500 },
  { level: 20, name: "Starter", minXp: 4000 },
  { level: 30, name: "Veteran", minXp: 7500 },
  { level: 40, name: "All-Star", minXp: 12000 },
  { level: 50, name: "Legend", minXp: 20000 }
];

export function calculateLevel(totalXp: number, levels = fallbackLevels) {
  return [...levels]
    .sort((a, b) => b.minXp - a.minXp)
    .find((level) => totalXp >= level.minXp) ?? fallbackLevels[0];
}
