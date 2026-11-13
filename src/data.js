import axios from "axios";
export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "/api",
  withCredentials: true,
  timeout: 55000,
});
export const allowDemo = import.meta.env.VITE_ALLOW_DEMO === "true";
export function summarize(logs) {
  const dates = new Map(),
    subjects = new Map();
  for (const l of logs) {
    dates.set(l.date, (dates.get(l.date) || 0) + l.duration);
    const id = l.subject?._id || l.subject;
    subjects.set(id, (subjects.get(id) || 0) + l.duration);
  }
  return {
    minutes: logs.reduce((s, l) => s + l.duration, 0),
    sessions: logs.length,
    activeDays: dates.size,
    activity: Array.from(dates, ([date, minutes]) => ({ date, minutes })),
    subjects: Array.from(subjects, ([subject, minutes]) => ({
      subject,
      minutes,
    })),
  };
}
export const today = () =>
  new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
export const dayAgo = (n) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
};
export const uid = () => crypto.randomUUID().replaceAll("-", "").slice(0, 24);
export const categories = [
  "General",
  "Examination",
  "Results",
  "Admit cards",
  "Scholarships",
  "Academic calendar",
  "Deadlines",
];
export const colors = [
  "#9981ba",
  "#7ba89a",
  "#d6aa76",
  "#87a4c5",
  "#ce91a4",
  "#b1b974",
];
export function initialDemo() {
  const subjects = [
    {
      _id: "s1",
      name: "Data Structures",
      color: colors[0],
      topics: [
        { _id: "t1", title: "Binary search trees", status: "Completed" },
        { _id: "t2", title: "Graph traversal", status: "In progress" },
        { _id: "t3", title: "Dynamic programming", status: "Not started" },
      ],
    },
    {
      _id: "s2",
      name: "Engineering Mathematics",
      color: colors[1],
      topics: [
        { _id: "t4", title: "Laplace transforms", status: "In progress" },
        { _id: "t5", title: "Fourier series", status: "Not started" },
      ],
    },
    {
      _id: "s3",
      name: "Database Management",
      color: colors[2],
      topics: [
        { _id: "t6", title: "Normalization", status: "Completed" },
        { _id: "t7", title: "Transactions", status: "Not started" },
      ],
    },
    {
      _id: "s4",
      name: "Operating Systems",
      color: colors[3],
      topics: [
        { _id: "t8", title: "Process scheduling", status: "In progress" },
        { _id: "t9", title: "Memory management", status: "Not started" },
      ],
    },
  ];
  const logs = [
    ["s1", "Binary search trees", 90, 0, "Completed"],
    ["s2", "Laplace transforms", 45, 0, "In progress"],
    ["s3", "Normalization", 60, 1, "Completed"],
    ["s4", "Process scheduling", 75, 2, "In progress"],
    ["s1", "Graph traversal", 100, 3, "In progress"],
    ["s2", "Fourier series", 40, 4, "In progress"],
    ["s3", "SQL practice", 80, 5, "Completed"],
    ["s1", "Recursion practice", 50, 6, "Completed"],
  ].map(([s, topic, duration, ago, status], i) => ({
    _id: "l" + i,
    subject: subjects.find((x) => x._id === s),
    topic,
    duration,
    date: dayAgo(ago),
    status,
    notes: "Example study session. Edit or delete this sample.",
  }));
  return {
    user: {
      _id: "demo",
      fullName: "Alex Morgan",
      email: "alex@example.com",
      university: "AKTU",
      course: "B.Tech",
      branch: "Computer Science",
      academicYear: 2,
      semester: 3,
      role: "student",
      bookmarks: [],
      readNotifications: [],
    },
    subjects,
    logs,
    notices: [
      [
        "Odd semester examination form",
        "An illustrative exam form notice. Confirm the actual process and dates on the official university portal.",
        "Examination",
        "high",
        3,
      ],
      [
        "Scholarship application checklist",
        "A sample reminder to prepare supporting documents. Check the official portal for actual eligibility and deadlines.",
        "Scholarships",
        "normal",
        7,
      ],
      [
        "Your semester academic calendar",
        "An example calendar notice to help you explore Acadly. No official university dates are asserted.",
        "Academic calendar",
        "normal",
        null,
      ],
      [
        "Semester result announcement",
        "A sample result notice. Visit the official university website to check the status of your results.",
        "Results",
        "normal",
        null,
      ],
    ].map(([title, body, category, priority, days], i) => ({
      _id: "n" + i,
      title,
      body,
      category,
      priority,
      publishedAt: dayAgo(i),
      deadline: days
        ? new Date(Date.now() + days * 86400000).toISOString()
        : null,
      sourceUrl: "https://aktu.ac.in/",
      sourceName: "Official AKTU portal reference",
      sample: true,
      university: "AKTU",
      courses: [],
      branches: [],
      academicYears: [],
      semesters: [],
    })),
    messages: [],
  };
}
export function readDemo() {
  try {
    return JSON.parse(localStorage.getItem("acadly-demo-v1")) || initialDemo();
  } catch {
    return initialDemo();
  }
}
export const saveDemo = (data) =>
  localStorage.setItem("acadly-demo-v1", JSON.stringify(data));
export const matches = (n, u) =>
  n.university === u.university &&
  [
    ["courses", "course"],
    ["branches", "branch"],
    ["academicYears", "academicYear"],
    ["semesters", "semester"],
  ].every(([a, b]) => !n[a]?.length || n[a].includes(u[b]));
