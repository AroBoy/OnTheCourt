import { PrismaClient, type PositionCode, type SelfAssessmentType } from "@prisma/client";
import { hashPassword } from "../src/lib/auth/password";

const prisma = new PrismaClient();

const players: Array<{
  name: string;
  email: string;
  jerseyNumber: number;
  heightCm: number;
  age: number;
  city: string;
  preferredPosition: PositionCode;
  secondaryPosition: PositionCode;
  currentMmr: number;
  totalXp: number;
  archetypes: SelfAssessmentType[];
}> = [
  { name: "Aro", email: "aro@example.com", jerseyNumber: 23, heightCm: 184, age: 34, city: "Marklowice", preferredPosition: "SG", secondaryPosition: "SF", currentMmr: 1382, totalXp: 7840, archetypes: ["SHOOTER", "TEAM_PLAYER", "DEFENDER"] },
  { name: "Tomek", email: "tomek@example.com", jerseyNumber: 7, heightCm: 188, age: 31, city: "Wodzislaw Slaski", preferredPosition: "SF", secondaryPosition: "SG", currentMmr: 1298, totalXp: 6240, archetypes: ["PHYSICAL", "SHOOTER", "REBOUNDER"] },
  { name: "Adam", email: "adam@example.com", jerseyNumber: 11, heightCm: 192, age: 29, city: "Rybnik", preferredPosition: "PF", secondaryPosition: "C", currentMmr: 1210, totalXp: 5880, archetypes: ["DEFENDER", "REBOUNDER", "PHYSICAL"] },
  { name: "Michal", email: "michal@example.com", jerseyNumber: 3, heightCm: 178, age: 27, city: "Radlin", preferredPosition: "PG", secondaryPosition: "SG", currentMmr: 1175, totalXp: 4120, archetypes: ["PLAYMAKER", "BALL_HANDLER", "SPEED"] },
  { name: "Bartek", email: "bartek@example.com", jerseyNumber: 15, heightCm: 197, age: 33, city: "Jastrzebie-Zdroj", preferredPosition: "C", secondaryPosition: "PF", currentMmr: 1138, totalXp: 3550, archetypes: ["REBOUNDER", "PHYSICAL", "DEFENDER"] },
  { name: "Kamil", email: "kamil@example.com", jerseyNumber: 9, heightCm: 181, age: 26, city: "Zory", preferredPosition: "SG", secondaryPosition: "PG", currentMmr: 1088, totalXp: 2980, archetypes: ["SHOOTER", "SPEED", "BALL_HANDLER"] },
  { name: "Pawel", email: "pawel@example.com", jerseyNumber: 31, heightCm: 186, age: 35, city: "Pszow", preferredPosition: "SF", secondaryPosition: "PF", currentMmr: 1064, totalXp: 2640, archetypes: ["TEAM_PLAYER", "DEFENDER", "PHYSICAL"] },
  { name: "Lukasz", email: "lukasz@example.com", jerseyNumber: 5, heightCm: 176, age: 28, city: "Rydultowy", preferredPosition: "PG", secondaryPosition: "SG", currentMmr: 1044, totalXp: 2190, archetypes: ["PLAYMAKER", "SPEED", "TEAM_PLAYER"] },
  { name: "Marcin", email: "marcin@example.com", jerseyNumber: 44, heightCm: 190, age: 32, city: "Mszana", preferredPosition: "PF", secondaryPosition: "SF", currentMmr: 1018, totalXp: 1880, archetypes: ["REBOUNDER", "TEAM_PLAYER", "PHYSICAL"] },
  { name: "Rafal", email: "rafal@example.com", jerseyNumber: 21, heightCm: 183, age: 30, city: "Godow", preferredPosition: "SG", secondaryPosition: "SF", currentMmr: 996, totalXp: 1440, archetypes: ["SHOOTER", "BALL_HANDLER", "TEAM_PLAYER"] },
  { name: "Dawid", email: "dawid@example.com", jerseyNumber: 10, heightCm: 180, age: 25, city: "Gorzyce", preferredPosition: "PG", secondaryPosition: "SG", currentMmr: 972, totalXp: 1180, archetypes: ["SPEED", "PLAYMAKER", "BALL_HANDLER"] },
  { name: "Olek", email: "olek@example.com", jerseyNumber: 33, heightCm: 194, age: 36, city: "Czyzowice", preferredPosition: "C", secondaryPosition: "PF", currentMmr: 948, totalXp: 920, archetypes: ["REBOUNDER", "DEFENDER", "PHYSICAL"] },
  { name: "Szymon", email: "szymon@example.com", jerseyNumber: 55, heightCm: 199, age: 30, city: "Wodzislaw Slaski", preferredPosition: "C", secondaryPosition: "PF", currentMmr: 1325, totalXp: 6800, archetypes: ["REBOUNDER", "PHYSICAL", "DEFENDER"] },
  { name: "Piotr", email: "piotr@example.com", jerseyNumber: 1, heightCm: 174, age: 24, city: "Radlin", preferredPosition: "PG", secondaryPosition: "SG", currentMmr: 1264, totalXp: 5400, archetypes: ["PLAYMAKER", "BALL_HANDLER", "SPEED"] },
  { name: "Norbert", email: "norbert@example.com", jerseyNumber: 8, heightCm: 187, age: 28, city: "Rybnik", preferredPosition: "SF", secondaryPosition: "SG", currentMmr: 1192, totalXp: 4700, archetypes: ["SHOOTER", "TEAM_PLAYER", "DEFENDER"] },
  { name: "Krzysiek", email: "krzysiek@example.com", jerseyNumber: 41, heightCm: 193, age: 37, city: "Pszow", preferredPosition: "PF", secondaryPosition: "C", currentMmr: 1112, totalXp: 3100, archetypes: ["REBOUNDER", "PHYSICAL", "TEAM_PLAYER"] },
  { name: "Mateusz", email: "mateusz@example.com", jerseyNumber: 14, heightCm: 182, age: 29, city: "Gorzyce", preferredPosition: "SG", secondaryPosition: "SF", currentMmr: 1032, totalXp: 2100, archetypes: ["SHOOTER", "SPEED", "BALL_HANDLER"] },
  { name: "Grzesiek", email: "grzesiek@example.com", jerseyNumber: 50, heightCm: 201, age: 39, city: "Mszana", preferredPosition: "C", secondaryPosition: "PF", currentMmr: 988, totalXp: 1600, archetypes: ["REBOUNDER", "DEFENDER", "PHYSICAL"] },
  { name: "Sebastian", email: "sebastian@example.com", jerseyNumber: 18, heightCm: 189, age: 33, city: "Jastrzebie-Zdroj", preferredPosition: "SF", secondaryPosition: "PF", currentMmr: 935, totalXp: 880, archetypes: ["TEAM_PLAYER", "DEFENDER", "PHYSICAL"] },
  { name: "Filip", email: "filip@example.com", jerseyNumber: 4, heightCm: 177, age: 23, city: "Zory", preferredPosition: "PG", secondaryPosition: "SG", currentMmr: 902, totalXp: 640, archetypes: ["PLAYMAKER", "SPEED", "BALL_HANDLER"] }
];

async function main() {
  const passwordHash = await hashPassword("Password123!");

  const sport = await prisma.sport.upsert({
    where: { code: "BASKETBALL" },
    update: {},
    create: {
      code: "BASKETBALL",
      name: "Basketball",
      teamSize: 5,
      scoreUnit: "POINTS",
      config: {
        positions: ["PG", "SG", "SF", "PF", "C"],
        selfAssessmentLimit: 3
      }
    }
  });

  const organization = await prisma.organization.upsert({
    where: { slug: "basket-marklowice" },
    update: {},
    create: {
      name: "Basket Marklowice",
      slug: "basket-marklowice"
    }
  });

  const group = await prisma.group.upsert({
    where: {
      organizationId_slug: {
        organizationId: organization.id,
        slug: "basketball"
      }
    },
    update: {},
    create: {
      organizationId: organization.id,
      sportId: sport.id,
      name: "Basketball",
      slug: "basketball"
    }
  });

  const season = await prisma.season.create({
    data: {
      organizationId: organization.id,
      groupId: group.id,
      name: "Season 2026/27",
      startDate: new Date("2026-08-01T00:00:00.000Z"),
      status: "ACTIVE"
    }
  });

  await Promise.all([
    prisma.xpRule.createMany({
      data: [
        { organizationId: organization.id, type: "CHECK_IN", amount: 10 },
        { organizationId: organization.id, type: "MATCH_WIN", amount: 5 },
        { organizationId: organization.id, type: "VOTE_CAST", amount: 1 },
        { organizationId: organization.id, type: "GAME_MVP", amount: 10 },
        { organizationId: organization.id, type: "BEST_DEFENDER", amount: 5 },
        { organizationId: organization.id, type: "TEAM_PLAYER", amount: 5 },
        { organizationId: organization.id, type: "OFFENSIVE_PLAYER", amount: 5 },
        { organizationId: organization.id, type: "REBOUNDER", amount: 5 },
        { organizationId: organization.id, type: "PLAYMAKER", amount: 5 },
        { organizationId: organization.id, type: "STREAK_3", amount: 10 },
        { organizationId: organization.id, type: "STREAK_5", amount: 20 },
        { organizationId: organization.id, type: "STREAK_10", amount: 50 }
      ],
      skipDuplicates: true
    }),
    prisma.levelConfig.createMany({
      data: [
        { organizationId: organization.id, level: 1, name: "Rookie", minXp: 0 },
        { organizationId: organization.id, level: 5, name: "Bench Player", minXp: 500 },
        { organizationId: organization.id, level: 10, name: "Rotation Player", minXp: 1500 },
        { organizationId: organization.id, level: 20, name: "Starter", minXp: 4000 },
        { organizationId: organization.id, level: 30, name: "Veteran", minXp: 7500 },
        { organizationId: organization.id, level: 40, name: "All-Star", minXp: 12000 },
        { organizationId: organization.id, level: 50, name: "Legend", minXp: 20000 }
      ],
      skipDuplicates: true
    }),
    prisma.achievement.createMany({
      data: [
        { groupId: group.id, code: "FIRST_GAME", name: "First Game", description: "Checked in for the first game.", icon: "check", xpReward: 10 },
        { groupId: group.id, code: "FIRST_WIN", name: "First Win", description: "Won the first match.", icon: "trophy", xpReward: 10 },
        { groupId: group.id, code: "FIRST_MVP", name: "First MVP", description: "Won first MVP vote.", icon: "star", xpReward: 15 },
        { groupId: group.id, code: "ATTENDANCE_STREAK_5", name: "Streak 5", description: "Attended five games in a row.", icon: "flame", xpReward: 20 }
      ],
      skipDuplicates: true
    })
  ]);

  const admin = await prisma.user.upsert({
    where: { email: "admin@example.com" },
    update: {},
    create: {
      email: "admin@example.com",
      name: "Admin",
      passwordHash
    }
  });

  await prisma.organizationMembership.upsert({
    where: { userId_organizationId: { userId: admin.id, organizationId: organization.id } },
    update: { role: "OWNER", status: "ACTIVE" },
    create: { userId: admin.id, organizationId: organization.id, role: "OWNER" }
  });

  await prisma.groupMembership.upsert({
    where: { userId_groupId: { userId: admin.id, groupId: group.id } },
    update: { role: "OWNER", status: "ACTIVE" },
    create: { userId: admin.id, groupId: group.id, role: "OWNER" }
  });

  await prisma.playerProfile.upsert({
    where: { userId_groupId: { userId: admin.id, groupId: group.id } },
    update: {},
      create: { userId: admin.id, groupId: group.id, displayName: "Admin", currentMmr: 1000 }
  });

  for (const player of players) {
    const user = await prisma.user.upsert({
      where: { email: player.email },
      update: {},
      create: {
        email: player.email,
        name: player.name,
        passwordHash
      }
    });

    await prisma.organizationMembership.upsert({
      where: { userId_organizationId: { userId: user.id, organizationId: organization.id } },
      update: { status: "ACTIVE" },
      create: { userId: user.id, organizationId: organization.id, role: "PLAYER" }
    });

    await prisma.groupMembership.upsert({
      where: { userId_groupId: { userId: user.id, groupId: group.id } },
      update: { status: "ACTIVE" },
      create: { userId: user.id, groupId: group.id, role: "PLAYER" }
    });

    const profile = await prisma.playerProfile.upsert({
      where: { userId_groupId: { userId: user.id, groupId: group.id } },
      update: {
        currentMmr: player.currentMmr,
        totalXp: player.totalXp,
        heightCm: player.heightCm,
        age: player.age,
        city: player.city,
        preferredPosition: player.preferredPosition,
        secondaryPosition: player.secondaryPosition
      },
      create: {
        userId: user.id,
        groupId: group.id,
        displayName: player.name,
        jerseyNumber: player.jerseyNumber,
        heightCm: player.heightCm,
        age: player.age,
        city: player.city,
        preferredPosition: player.preferredPosition,
        secondaryPosition: player.secondaryPosition,
        dominantHand: "RIGHT",
        experienceLevel: "AMATEUR",
        favoritePlayer: player.name === "Aro" ? "Shaquille O'Neal" : null,
        favoriteTeam: player.name === "Aro" ? "Los Angeles Lakers" : null,
        currentMmr: player.currentMmr,
        totalXp: player.totalXp
      }
    });

    await prisma.playerSelfAssessment.createMany({
      data: player.archetypes.map((type) => ({
        playerProfileId: profile.id,
        type
      })),
      skipDuplicates: true
    });

    await prisma.playerAttributes.upsert({
      where: { playerProfileId: profile.id },
      update: {},
      create: {
        playerProfileId: profile.id,
        offense: 58 + Math.round((player.currentMmr - 900) / 20),
        defense: player.archetypes.includes("DEFENDER") ? 82 : 62,
        teamwork: player.archetypes.includes("TEAM_PLAYER") ? 86 : 65,
        impact: 55 + Math.round((player.currentMmr - 900) / 18)
      }
    });
  }

  const upcomingEvent = await prisma.event.create({
    data: {
      groupId: group.id,
      seasonId: season.id,
      createdById: admin.id,
      title: "Tuesday Basketball",
      location: "Hala Sportowa",
      startsAt: new Date("2026-08-25T17:00:00.000Z"),
      registrationDeadline: new Date("2026-08-25T13:00:00.000Z"),
      maxPlayers: 20,
      status: "OPEN"
    }
  });

  const profiles = await prisma.playerProfile.findMany({
    where: { groupId: group.id, displayName: { not: "Admin" } },
    take: 20,
    orderBy: { currentMmr: "desc" }
  });

  await prisma.attendance.createMany({
    data: profiles.map((profile) => ({
      eventId: upcomingEvent.id,
      playerProfileId: profile.id,
      registeredStatus: "GOING",
      checkedIn: false,
      statusChangedAt: new Date()
    })),
    skipDuplicates: true
  });

  console.log("Seed complete.");
  console.log("Admin login: admin@example.com / Password123!");
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
