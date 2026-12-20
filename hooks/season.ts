// The calendar of the season: when the mod is on, the countdown, and the gift messages.
// Everything here is plain logic, shared by the hooks module and the surface modules.

/** The mod is on from December 1 through New Year's Day, and off from January 2. */
export const isSeason = (month: number, day: number): boolean => month === 12 || (month === 1 && day === 1)

export const isChristmasDay = (month: number, day: number): boolean => month === 12 && day === 25

/** The days Santa greets each new session: from five days before Christmas to the day after. */
export const isGreetingDay = (month: number, day: number): boolean => month === 12 && day >= 20 && day <= 26

export const isNewYearsDay = (month: number, day: number): boolean => month === 1 && day === 1

/** Days until December 25, 0 on the day and after it. */
export const daysUntilChristmas = (month: number, day: number): number => (month === 12 && day < 25 ? 25 - day : 0)

/** The status line: longest first, the band takes the first that fits. */
export const countdownLines = (month: number, day: number): string[] => {
  if (month === 1) {
    return ['Happy New Year! The decorations pack themselves away tomorrow', 'Happy New Year!', 'New Year']
  }
  if (day === 24) {
    return ['Christmas Eve! Santa is on his way', 'Christmas Eve!', 'Xmas Eve']
  }
  if (day === 25) {
    return ['Merry Christmas!', 'Merry Xmas', 'Xmas']
  }
  if (day === 31) {
    return ["New Year's Eve! One last commit for the year", "New Year's Eve!", 'NYE']
  }
  if (day > 25) {
    return ['Happy holidays, see you in the new year', 'Happy holidays', 'Holidays']
  }
  const left = 25 - day

  return [`${left} ${left === 1 ? 'day' : 'days'} until Christmas`, `${left}d to Christmas`, `${left}d`]
}

/** The line pinned under the prompt. */
export const statusLine = (month: number, day: number): string => {
  const [line] = countdownLines(month, day)

  if (month === 12 && day < 24) {
    return `🎄 ${line}`
  }

  return `🎅 ${line ?? ''}`
}

// ---------------------------------------------------------------------------------------------
// The spinner while Claude works, and the line that closes a turn.

export const SPINNER_WORDS = [
  'Wrapping presents',
  'Checking the list twice',
  'Feeding the reindeer',
  'Untangling the lights',
  'Baking gingerbread',
  'Polishing the sleigh',
  'Building a snowman',
  'Sipping hot cocoa',
  'Hanging stockings',
  'Decking the halls',
  'Jingling all the way',
  'Waxing the sleigh runners',
  'Sorting the mail for Santa',
  'Roasting chestnuts',
  'Knitting a scarf',
  'Trimming the tree',
  'Tying bows',
  'Humming carols',
  'Shoveling snow',
  'Warming up by the fire',
  'Consulting the elves',
  'Stirring the eggnog',
  'Catching snowflakes',
  'Tuning the sleigh bells',
] as const

export const DONE_WORDS = [
  'Wrapped',
  'Gift-wrapped',
  'Sleighed',
  'Jingled',
  'Frosted',
  'Decorated',
  'Baked',
  'Unwrapped',
  'Tinseled',
  'Snowed in',
] as const

/** A stable pick for a given seed text, so a turn keeps its one word while it animates. */
export const pickBySeed = <T>(list: readonly T[], seed: string): T => {
  let h = 2166136261

  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i)
    h = Math.imul(h, 16777619) >>> 0
  }

  return list[h % list.length] ?? list[0]!
}

// The empty prompt's hint in the season: real requests, with a little tinsel on them.
export const PLACEHOLDERS = [
  'check my code twice, like Santa checks his list',
  'wrap up this function and tie a bow on it',
  'find the bugs hiding under the tree',
  'deck the halls with unit tests',
  'tidy the workshop: clean up unused code',
  'write the README like a letter to Santa',
  'make the build as green as a Christmas tree',
  'explain this file over a cup of cocoa',
] as const
