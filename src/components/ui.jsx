import { Link } from "react-router-dom";
import { GraduationCap, BookOpen } from "lucide-react";

export function Brand() {
  return (
    <Link to="/" className="brand">
      <span>
        <GraduationCap size={25} strokeWidth={1.6} />
      </span>
      acadly<span className="brand-dot">.</span>
    </Link>
  );
}

export function PageHeading({ eyebrow, title, description, children }) {
  return (
    <div className="page-heading">
      <div>
        {eyebrow && <div className="eyebrow">{eyebrow}</div>}
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      <div className="heading-actions">{children}</div>
    </div>
  );
}

export function Empty({ icon: I = BookOpen, title, text, children }) {
  return (
    <div className="empty">
      <I size={30} />
      <h3>{title}</h3>
      <p>{text}</p>
      {children}
    </div>
  );
}

export function Field({ label, children, ...props }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children || <input {...props} />}
    </label>
  );
}

export function AcademicFields({ values, set }) {
  const field = (key, value) => set((v) => ({ ...v, [key]: value }));
  return (
    <>
      <Field
        label="Full name"
        value={values.fullName}
        required
        maxLength={100}
        minLength={2}
        onChange={(e) => field("fullName", e.target.value)}
      />
      <div className="form-grid">
        <Field label="University">
          <select
            required
            value={values.university}
            onChange={(e) => field("university", e.target.value)}
          >
            <option value="AKTU">AKTU</option>
            <option value="Other">Other university</option>
          </select>
        </Field>
        <Field label="Course">
          <select
            required
            value={values.course}
            onChange={(e) => field("course", e.target.value)}
          >
            {["B.Tech", "M.Tech", "B.Pharm", "MBA", "MCA", "B.Arch"].map(
              (c) => (
                <option key={c}>{c}</option>
              ),
            )}
          </select>
        </Field>
      </div>
      <Field
        label="Branch"
        required
        value={values.branch}
        onChange={(e) => field("branch", e.target.value)}
        placeholder="e.g. Computer Science"
        maxLength={100}
      />
      <div className="form-grid">
        <Field label="Academic year">
          <select
            value={values.academicYear}
            onChange={(e) => field("academicYear", Number(e.target.value))}
          >
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <option value={n} key={n}>
                Year {n}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Current semester">
          <select
            value={values.semester}
            onChange={(e) => field("semester", Number(e.target.value))}
          >
            {Array.from({ length: 12 }, (_, i) => i + 1).map((n) => (
              <option value={n} key={n}>
                Semester {n}
              </option>
            ))}
          </select>
        </Field>
      </div>
    </>
  );
}
