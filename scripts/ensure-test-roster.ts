import {
  PrismaClient,
  type PlayerProfile,
  type PositionCode,
  type SelfAssessmentType
} from "@prisma/client";
import { balanceTeams } from "../src/domain/teams/balance-teams";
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
  { name: "Szymon", email: "szymon@example.com", jerseyNumber: 55, heightCm: 199, age: 30, city: "Wodzislaw Slaski", preferredPosition: "C", secondaryPosition: "PF", currentMmr: 1325, totalXp: 6800, archetypes: ["REBOUNDER", "PHYSICAL", "DEFENDER"] },
  { name: "Piotr", email: "piotr@example.com", jerseyNumber: 1, heightCm: 174, age: 24, city: "Radlin", preferredPosition: "PG", secondaryPosition: "SG", currentMmr: 1264, totalXp: 5400, archetypes: ["PLAYMAKER", "BALL_HANDLER", "SPEED"] },
  { name: "Adam", email: "adam@example.com", jerseyNumber: 11, heightCm: 192, age: 29, city: "Rybnik", preferredPosition: "PF", secondaryPosition: "C", currentMmr: 1210, totalXp: 5880, archetypes: ["DEFENDER", "REBOUNDER", "PHYSICAL"] },
  { name: "Norbert", email: "norbert@example.com", jerseyNumber: 8, heightCm: 187, age: 28, city: "Rybnik", preferredPosition: "SF", secondaryPosition: "SG", currentMmr: 1192, totalXp: 4700, archetypes: ["SHOOTER", "TEAM_PLAYER", "DEFENDER"] },
  { name: "Michal", email: "michal@example.com", jerseyNumber: 3, heightCm: 178, age: 27, city: "Radlin", preferredPosition: "PG", secondaryPosition: "SG", currentMmr: 1175, totalXp: 4120, archetypes: ["PLAYMAKER", "BALL_HANDLER", "SPEED"] },
  { name: "Bartek", email: "bartek@example.com", jerseyNumber: 15, heightCm: 197, age: 33, city: "Jastrzebie-Zdroj", preferredPosition: "C", secondaryPosition: "PF", currentMmr: 1138, totalXp: 3550, archetypes: ["REBOUNDER", "PHYSICAL", "DEFENDER"] },
  { name: "Krzysiek", email: "krzysiek@example.com", jerseyNumber: 41, heightCm: 193, age: 37, city: "Pszow", preferredPosition: "PF", secondaryPosition: "C", currentMmr: 1112, totalXp: 3100, archetypes: ["REBOUNDER", "PHYSICAL", "TEAM_PLAYER"] },
  { name: "Kamil", email: "kamil@example.com", jerseyNumber: 9, heightCm: 181, age: 26, city: "Zory", preferredPosition: "SG", secondaryPosition: "PG", currentMmr: 1088, totalXp: 2980, archetypes: ["SHOOTER", "SPEED", "BALL_HANDLER"] },
  { name: "Pawel", email: "pawel@example.com", jerseyNumber: 31, heightCm: 186, age: 35, city: "Pszow", preferredPosition: "SF", secondaryPosition: "PF", currentMmr: 1064, totalXp: 2640, archetypes: ["TEAM_PLAYER", "DEFENDER", "PHYSICAL"] },
  { name: "Lukasz", email: "lukasz@example.com", jerseyNumber: 5, heightCm: 176, age: 28, city: "Rydultowy", preferredPosition: "PG", secondaryPosition: "SG", currentMmr: 1044, totalXp: 2190, archetypes: ["PLAYMAKER", "SPEED", "TEAM_PLAYER"] },
  { name: "Mateusz", email: "mateusz@example.com", jerseyNumber: 14, heightCm: 182, age: 29, city: "Gorzyce", preferredPosition: "SG", secondaryPosition: "SF", currentMmr: 1032, totalXp: 2100, archetypes: ["SHOOTER", "SPEED", "BALL_HANDLER"] },
  { name: "Marcin", email: "marcin@example.com", jerseyNumber: 44, heightCm: 190, age: 32, city: "Mszana", preferredPosition: "PF", secondaryPosition: "SF", currentMmr: 1018, totalXp: 1880, archetypes: ["REBOUNDER", "TEAM_PLAYER", "PHYSICAL"] },
  { name: "Grzesiek", email: "grzesiek@example.com", jerseyNumber: 50, heightCm: 201, age: 39, city: "Mszana", preferredPosition: "C", secondaryPosition: "PF", currentMmr: 988, totalXp: 1600, archetypes: ["REBOUNDER", "DEFENDER", "PHYSICAL"] },
  { name: "Rafal", email: "rafal@example.com", jerseyNumber: 21, heightCm: 183, age: 30, city: "Godow", preferredPosition: "SG", secondaryPosition: "SF", currentMmr: 996, totalXp: 1440, archetypes: ["SHOOTER", "BALL_HANDLER", "TEAM_PLAYER"] },
  { name: "Dawid", email: "dawid@example.com", jerseyNumber: 10, heightCm: 180, age: 25, city: "Gorzyce", preferredPosition: "PG", secondaryPosition: "SG", currentMmr: 972, totalXp: 1180, archetypes: ["SPEED", "PLAYMAKER", "BALL_HANDLER"] },
  { name: "Olek", email: "olek@example.com", jerseyNumber: 33, heightCm: 194, age: 36, city: "Czyzowice", preferredPosition: "C", secondaryPosition: "PF", currentMmr: 948, totalXp: 920, archetypes: ["REBOUNDER", "DEFENDER", "PHYSICAL"] },
  { name: "Sebastian", email: "sebastian@example.com", jerseyNumber: 18, heightCm: 189, age: 33, city: "Jastrzebie-Zdroj", preferredPosition: "SF", secondaryPosition: "PF", currentMmr: 935, totalXp: 880, archetypes: ["TEAM_PLAYER", "DEFENDER", "PHYSICAL"] },
  { name: "Filip", email: "filip@example.com", jerseyNumber: 4, heightCm: 177, age: 23, city: "Zory", preferredPosition: "PG", secondaryPosition: "SG", currentMmr: 902, totalXp: 640, archetypes: ["PLAYMAKER", "SPEED", "BALL_HANDLER"] }
];

async function main() {
  const eventIdsFromArgs = process.argv.slice(2);
  const passwordHash = await hashPassword("Password123!");
  const organization = await prisma.organization.findFirstOrThrow({
    where: { slug: "basket-marklowice" }
  });
  const group = await prisma.group.findFirstOrThrow({
    where: {
      organizationId: organization.id,
      slug: "basketball"
    }
  });

  const profiles: PlayerProfile[] = [];

  for (const player of players) {
    const user = await prisma.user.upsert({
      where: { email: player.email },
      update: { name: player.name },
      create: {
        email: player.email,
        name: player.name,
        passwordHash
      }
    });

    await prisma.organizationMembership.upsert({
      where: { userId_organizationId: { userId: user.id, organizationId: organization.id } },
      update: { role: "PLAYER", status: "ACTIVE" },
      create: { userId: user.id, organizationId: organization.id, role: "PLAYER" }
    });

    await prisma.groupMembership.upsert({
      where: { userId_groupId: { userId: user.id, groupId: group.id } },
      update: { role: "PLAYER", status: "ACTIVE" },
      create: { userId: user.id, groupId: group.id, role: "PLAYER" }
    });

    const profile = await prisma.playerProfile.upsert({
      where: { userId_groupId: { userId: user.id, groupId: group.id } },
      update: {
        displayName: player.name,
        jerseyNumber: player.jerseyNumber,
        heightCm: player.heightCm,
        age: player.age,
        city: player.city,
        preferredPosition: player.preferredPosition,
        secondaryPosition: player.secondaryPosition,
        currentMmr: player.currentMmr,
        totalXp: player.totalXp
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
        currentMmr: player.currentMmr,
        totalXp: player.totalXp
      }
    });

    profiles.push(profile);

    await prisma.playerSelfAssessment.createMany({
      data: player.archetypes.map((type) => ({ playerProfileId: profile.id, type })),
      skipDuplicates: true
    });

    await prisma.playerAttributes.upsert({
      where: { playerProfileId: profile.id },
      update: {
        offense: 58 + Math.round((player.currentMmr - 900) / 20),
        defense: player.archetypes.includes("DEFENDER") ? 82 : 62,
        teamwork: player.archetypes.includes("TEAM_PLAYER") ? 86 : 65,
        impact: 55 + Math.round((player.currentMmr - 900) / 18)
      },
      create: {
        playerProfileId: profile.id,
        offense: 58 + Math.round((player.currentMmr - 900) / 20),
        defense: player.archetypes.includes("DEFENDER") ? 82 : 62,
        teamwork: player.archetypes.includes("TEAM_PLAYER") ? 86 : 65,
        impact: 55 + Math.round((player.currentMmr - 900) / 18)
      }
    });
  }

  const events = eventIdsFromArgs.length
    ? await prisma.event.findMany({
        where: {
          id: { in: eventIdsFromArgs },
          groupId: group.id
        }
      })
    : await prisma.event.findMany({
        where: { groupId: group.id },
        orderBy: { createdAt: "desc" },
        take: 2
      });

  for (const event of events) {
    await prisma.event.update({
      where: { id: event.id },
      data: { maxPlayers: Math.max(event.maxPlayers, profiles.length) }
    });

    await prisma.attendance.createMany({
      data: profiles.map((profile) => ({
        eventId: event.id,
        playerProfileId: profile.id,
        registeredStatus: "GOING",
        checkedIn: event.status === "FINISHED",
        checkedInAt: event.status === "FINISHED" ? new Date() : null,
        statusChangedAt: new Date()
      })),
      skipDuplicates: true
    });

    await prisma.attendance.updateMany({
      where: {
        eventId: event.id,
        playerProfileId: { in: profiles.map((profile) => profile.id) }
      },
      data: {
        registeredStatus: "GOING",
        waitlistPosition: null
      }
    });

    const balanced = balanceTeams(profiles);

    await prisma.$transaction(async (tx) => {
      const [whiteTeam, blackTeam] = await Promise.all([
        tx.team.upsert({
          where: { eventId_code: { eventId: event.id, code: "WHITE" } },
          update: { name: "Biali", colorHex: "#f8fafc", sortOrder: 1 },
          create: {
            eventId: event.id,
            code: "WHITE",
            name: "Biali",
            colorHex: "#f8fafc",
            sortOrder: 1
          }
        }),
        tx.team.upsert({
          where: { eventId_code: { eventId: event.id, code: "BLACK" } },
          update: { name: "Czarni", colorHex: "#020617", sortOrder: 2 },
          create: {
            eventId: event.id,
            code: "BLACK",
            name: "Czarni",
            colorHex: "#020617",
            sortOrder: 2
          }
        })
      ]);

      await tx.teamMember.deleteMany({
        where: {
          team: { eventId: event.id },
          playerProfileId: { in: profiles.map((profile) => profile.id) }
        }
      });

      await tx.teamMember.createMany({
        data: [
          ...balanced.white.map((profile) => ({
            teamId: whiteTeam.id,
            playerProfileId: profile.id
          })),
          ...balanced.black.map((profile) => ({
            teamId: blackTeam.id,
            playerProfileId: profile.id
          }))
        ],
        skipDuplicates: true
      });
    });

    console.log(
      `${event.title}: ${balanced.white.length}:${balanced.black.length}, MMR ${balanced.score.whiteMmr}:${balanced.score.blackMmr}, C ${balanced.score.whiteCenters}:${balanced.score.blackCenters}`
    );
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
