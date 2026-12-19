// Shared by sample-seed.ts and sample-reset.ts so both agree on which rows are sample data.

export const MINUTE = 60_000;

// createdMinAgo / checkedInMinAgo: minutes before the seed runs. All sample vendors are checked in.
export const SAMPLE = [
  { name: 'Jimmy Johnson', createdMinAgo: 70, checkedInMinAgo: 55 },
  { name: 'Michael Irving', createdMinAgo: 65, checkedInMinAgo: 50 },
  { name: 'Troy Aikman', createdMinAgo: 60, checkedInMinAgo: 50 },
  { name: 'Val Kilmer', createdMinAgo: 66, checkedInMinAgo: 49 },
];
