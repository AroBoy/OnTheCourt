export type TeamTheme = {
  code: string;
  name: string;
  aliases: string[];
  primary: string;
  secondary: string;
  accent: string;
  accentText: string;
  logoUrl: string | null;
  softAccent: string;
  glow: string;
  panel: string;
  label: string;
};

export const defaultTeamTheme: TeamTheme = {
  code: "OTC",
  name: "On The Court",
  aliases: ["on the court", "otc"],
  primary: "#0a0f14",
  secondary: "#17120b",
  accent: "#f97316",
  accentText: "#050505",
  logoUrl: null,
  softAccent: "rgba(249,115,22,0.18)",
  glow: "rgba(249,115,22,0.22)",
  panel: "rgba(0,0,0,0.42)",
  label: "#38bdf8"
};

export const nbaTeamThemes: TeamTheme[] = [
  createTheme("ATL", "Atlanta Hawks", "#E03A3E", "#26282A", "#C1D32F", "#050505", "atl", ["hawks"]),
  createTheme("BOS", "Boston Celtics", "#007A33", "#BA9653", "#FFFFFF", "#050505", "bos", ["celtics"]),
  createTheme("BKN", "Brooklyn Nets", "#000000", "#777777", "#FFFFFF", "#050505", "bkn", ["nets"]),
  createTheme("CHA", "Charlotte Hornets", "#1D1160", "#00788C", "#A1A1A4", "#050505", "cha", ["hornets"]),
  createTheme("CHI", "Chicago Bulls", "#CE1141", "#000000", "#FFFFFF", "#050505", "chi", ["bulls"]),
  createTheme("CLE", "Cleveland Cavaliers", "#860038", "#041E42", "#FDBB30", "#050505", "cle", [
    "cavaliers",
    "cavs"
  ]),
  createTheme("DAL", "Dallas Mavericks", "#00538C", "#002B5E", "#B8C4CA", "#050505", "dal", [
    "mavericks",
    "mavs"
  ]),
  createTheme("DEN", "Denver Nuggets", "#0E2240", "#8B2131", "#FEC524", "#050505", "den", ["nuggets"]),
  createTheme("DET", "Detroit Pistons", "#C8102E", "#1D42BA", "#BEC0C2", "#050505", "det", ["pistons"]),
  createTheme("GSW", "Golden State Warriors", "#1D428A", "#FFC72C", "#FFFFFF", "#050505", "gs", [
    "warriors",
    "golden state"
  ]),
  createTheme("HOU", "Houston Rockets", "#CE1141", "#000000", "#C4CED4", "#050505", "hou", ["rockets"]),
  createTheme("IND", "Indiana Pacers", "#002D62", "#FDBB30", "#BEC0C2", "#050505", "ind", ["pacers"]),
  createTheme("LAC", "LA Clippers", "#C8102E", "#1D428A", "#FFFFFF", "#050505", "lac", [
    "clippers",
    "los angeles clippers"
  ]),
  createTheme("LAL", "Los Angeles Lakers", "#552583", "#120719", "#FDB927", "#050505", "lal", [
    "lakers",
    "la lakers"
  ]),
  createTheme("MEM", "Memphis Grizzlies", "#5D76A9", "#12173F", "#F5B112", "#050505", "mem", ["grizzlies"]),
  createTheme("MIA", "Miami Heat", "#98002E", "#000000", "#F9A01B", "#050505", "mia", ["heat"]),
  createTheme("MIL", "Milwaukee Bucks", "#00471B", "#EEE1C6", "#0077C0", "#050505", "mil", ["bucks"]),
  createTheme("MIN", "Minnesota Timberwolves", "#0C2340", "#236192", "#78BE20", "#050505", "min", [
    "timberwolves",
    "wolves"
  ]),
  createTheme("NOP", "New Orleans Pelicans", "#0C2340", "#C8102E", "#85714D", "#FFFFFF", "no", [
    "pelicans"
  ]),
  createTheme("NYK", "New York Knicks", "#006BB6", "#BEC0C2", "#F58426", "#050505", "ny", ["knicks"]),
  createTheme("OKC", "Oklahoma City Thunder", "#007AC1", "#002D62", "#EF3B24", "#050505", "okc", [
    "thunder"
  ]),
  createTheme("ORL", "Orlando Magic", "#0077C0", "#000000", "#C4CED4", "#050505", "orl", ["magic"]),
  createTheme("PHI", "Philadelphia 76ers", "#006BB6", "#ED174C", "#FFFFFF", "#050505", "phi", [
    "76ers",
    "sixers"
  ]),
  createTheme("PHX", "Phoenix Suns", "#1D1160", "#000000", "#E56020", "#050505", "phx", ["suns"]),
  createTheme("POR", "Portland Trail Blazers", "#E03A3E", "#000000", "#FFFFFF", "#050505", "por", [
    "trail blazers",
    "blazers"
  ]),
  createTheme("SAC", "Sacramento Kings", "#5A2D81", "#63727A", "#FFFFFF", "#050505", "sac", ["kings"]),
  createTheme("SAS", "San Antonio Spurs", "#000000", "#8A8D8F", "#C4CED4", "#050505", "sa", ["spurs"]),
  createTheme("TOR", "Toronto Raptors", "#CE1141", "#000000", "#B4975A", "#050505", "tor", ["raptors"]),
  createTheme("UTA", "Utah Jazz", "#002B5C", "#00471B", "#F9A01B", "#050505", "utah", ["jazz"]),
  createTheme("WAS", "Washington Wizards", "#002B5C", "#E31837", "#C4CED4", "#050505", "wsh", ["wizards"])
];

export function findNbaTeamTheme(favoriteTeam: string | null | undefined) {
  const normalizedTeam = normalizeTeamName(favoriteTeam);

  if (!normalizedTeam) {
    return null;
  }

  return (
    nbaTeamThemes.find((team) =>
      [team.code, team.name, ...team.aliases].some((candidate) => normalizeTeamName(candidate) === normalizedTeam)
    ) ??
    nbaTeamThemes.find((team) =>
      [team.name, ...team.aliases].some((candidate) => normalizeTeamName(candidate).includes(normalizedTeam))
    ) ??
    null
  );
}

export function getTeamThemeByFavoriteTeam(favoriteTeam: string | null | undefined) {
  return findNbaTeamTheme(favoriteTeam) ?? defaultTeamTheme;
}

export function resolveFavoriteTeamName(favoriteTeam: string | null | undefined) {
  return findNbaTeamTheme(favoriteTeam)?.name ?? favoriteTeam ?? "";
}

function createTheme(
  code: string,
  name: string,
  primary: string,
  secondary: string,
  accent: string,
  accentText: string,
  logoCode: string,
  aliases: string[]
): TeamTheme {
  return {
    code,
    name,
    aliases: [code, name, ...aliases],
    primary,
    secondary,
    accent,
    accentText,
    logoUrl: `https://a.espncdn.com/i/teamlogos/nba/500/${logoCode}.png`,
    softAccent: hexToRgba(accent, 0.2),
    glow: hexToRgba(primary, 0.34),
    panel: hexToRgba(primary, 0.6),
    label: accent
  };
}

function normalizeTeamName(value: string | null | undefined) {
  return value?.trim().toLowerCase().replace(/\s+/g, " ") ?? "";
}

function hexToRgba(hex: string, alpha: number) {
  const cleanHex = hex.replace("#", "");
  const value = Number.parseInt(cleanHex, 16);
  const red = (value >> 16) & 255;
  const green = (value >> 8) & 255;
  const blue = value & 255;

  return `rgba(${red},${green},${blue},${alpha})`;
}
