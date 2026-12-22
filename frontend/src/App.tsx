import { useEffect, useState } from "react";
import api from "./api";

type User = {
  id: number;
  name: string;
  email: string;
  role: string;
};

type Instrument = {
  id: number;
  instrument_name: string;
  instrument_type: string;
  serial_number: string;
  manufacturer: string;
  location: string;
};

type Application = {
  id: number;
  instrument_id: number;
  applicant_id: number;
  assigned_gatc_id: number | null;
  status: string;
  purpose: string;
  remarks: string;
};

type Certificate = {
  id: number;
  certificate_number: string;
  issue_date: string;
  expiry_date: string;
  verification_url: string;
};

// Convert backend errors into readable text.
function getErrorMessage(err: any, fallback: string): string {
  const detail = err?.response?.data?.detail;

  if (typeof detail === "string") {
    return detail;
  }

  if (Array.isArray(detail)) {
    return detail
      .map((item: any) => {
        if (typeof item === "string") return item;
        return item?.msg || "Invalid input";
      })
      .join(", ");
  }

  if (detail && typeof detail === "object") {
    return detail.msg || detail.message || fallback;
  }

  return err?.message || fallback;
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);

  const [email, setEmail] = useState("applicant@metriq.local");
  const [password, setPassword] = useState("Applicant@123");

  const [instruments, setInstruments] = useState<Instrument[]>([]);
  const [applications, setApplications] = useState<Application[]>([]);
  const [certificates, setCertificates] = useState<Certificate[]>([]);

  const [message, setMessage] = useState("");

  const [instrumentName, setInstrumentName] = useState("Digital Weighing Scale");
  const [instrumentType, setInstrumentType] = useState("Weighing Instrument");
  const [serial, setSerial] = useState("METRIQ-DEMO-001");
  const [manufacturer, setManufacturer] = useState("Demo Manufacturer");
  const [location, setLocation] = useState("Coimbatore");

  const [selectedInstrument, setSelectedInstrument] = useState(0);
  const [selectedApp, setSelectedApp] = useState(0);

  const [gatcId, setGatcId] = useState("3");
  const [remarks, setRemarks] = useState(
    "Reviewed through MetriQ prototype."
  );

  const [inspectionResult, setInspectionResult] = useState("PASS");
  const [inspectionReport, setInspectionReport] = useState(
    "Demo inspection completed."
  );

  async function loadData() {
    if (!user) return;

    try {
      const [i, a, c] = await Promise.all([
        api.get("/api/instruments"),
        api.get("/api/applications"),
        api.get("/api/certificates"),
      ]);

      setInstruments(i.data);
      setApplications(a.data);
      setCertificates(c.data);

      if (!selectedInstrument && i.data[0]) {
        setSelectedInstrument(i.data[0].id);
      }

      if (!selectedApp && a.data[0]) {
        setSelectedApp(a.data[0].id);
      }
    } catch (err: any) {
      setMessage(
        getErrorMessage(
          err,
          "Could not load data. Check backend and PostgreSQL."
        )
      );
    }
  }

  useEffect(() => {
    loadData();
  }, [user]);

  // LOGIN
  async function login(e: React.FormEvent) {
    e.preventDefault();
    setMessage("");

    try {
      const { data } = await api.post("/api/auth/login", {
        email,
        password,
      });

      localStorage.setItem("metriq_token", data.access_token);

      setUser(data.user);
      setMessage("Signed in successfully.");
    } catch (err: any) {
      setMessage(
        getErrorMessage(err, "Login failed. Please try again.")
      );
    }
  }

  // LOGOUT
  function logout() {
    localStorage.removeItem("metriq_token");

    setUser(null);
    setInstruments([]);
    setApplications([]);
    setCertificates([]);
    setMessage("");
  }

  // REGISTER INSTRUMENT
  async function addInstrument(e: React.FormEvent) {
    e.preventDefault();

    try {
      await api.post("/api/instruments", {
        instrument_name: instrumentName,
        instrument_type: instrumentType,
        serial_number: serial,
        manufacturer,
        location,
      });

      setMessage("Instrument registered successfully.");
      await loadData();
    } catch (err: any) {
      setMessage(
        getErrorMessage(err, "Could not register instrument.")
      );
    }
  }

  // CREATE VERIFICATION APPLICATION
  async function createApplication() {
    try {
      await api.post("/api/applications", {
        instrument_id: selectedInstrument,
        purpose: "Initial verification",
      });

      setMessage("Verification application submitted.");
      await loadData();
    } catch (err: any) {
      setMessage(
        getErrorMessage(err, "Could not submit application.")
      );
    }
  }

  // LMO REVIEW
  async function review(decision: string) {
    if (!selectedApp) {
      setMessage("Please select an application.");
      return;
    }

    try {
      await api.patch(`/api/applications/${selectedApp}/review`, {
        decision,
        remarks,
        gatc_id:
          decision === "ASSIGN" ? Number(gatcId) : null,
      });

      setMessage(
        `Application ${decision.toLowerCase()} completed.`
      );

      await loadData();
    } catch (err: any) {
      setMessage(
        getErrorMessage(err, "Review action failed.")
      );
    }
  }

  // GATC INSPECTION
  async function submitInspection() {
    if (!selectedApp) {
      setMessage("Please select an application.");
      return;
    }

    try {
      await api.post(
        `/api/applications/${selectedApp}/inspection`,
        {
          result: inspectionResult,
          report: inspectionReport,
        }
      );

      setMessage("Inspection report submitted.");
      await loadData();
    } catch (err: any) {
      setMessage(
        getErrorMessage(err, "Inspection submission failed.")
      );
    }
  }

  // DOWNLOAD CERTIFICATE PDF
  async function downloadCertificate(id: number, name: string) {
    try {
      const res = await api.get(`/api/certificates/${id}/pdf`, {
        responseType: "blob",
      });

      const url = URL.createObjectURL(res.data);

      const a = document.createElement("a");
      a.href = url;
      a.download = `${name}.pdf`;

      document.body.appendChild(a);
      a.click();
      a.remove();

      URL.revokeObjectURL(url);
    } catch (err: any) {
      setMessage(
        getErrorMessage(err, "Certificate download failed.")
      );
    }
  }

  // LOGIN PAGE
  if (!user) {
    return (
      <main className="min-h-screen grid place-items-center p-5">
        <form
          onSubmit={login}
          className="w-full max-w-md bg-white p-8 rounded-2xl shadow-xl"
        >
          <div className="text-teal-700 font-bold tracking-widest text-sm">
            METRIQ • DIGITAL TRUST
          </div>

          <h1 className="text-3xl font-bold mt-3">
            Welcome back
          </h1>

          <p className="text-slate-500 mt-2">
            Sign in to the verification and certification portal.
          </p>

          <label className="block text-sm font-semibold mt-6">
            Email
          </label>

          <input
            type="email"
            required
            className="w-full border rounded-lg p-3 mt-1"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />

          <label className="block text-sm font-semibold mt-4">
            Password
          </label>

          <input
            type="password"
            required
            className="w-full border rounded-lg p-3 mt-1"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />

          <button
            type="submit"
            className="w-full bg-teal-700 hover:bg-teal-800 text-white rounded-lg p-3 mt-6 font-semibold"
          >
            Sign in
          </button>

          <p className="text-xs text-slate-500 mt-4">
            Demo logins are listed in the README.
            Registration API is available at /docs.
          </p>

          {message && (
            <p className="text-sm mt-3 text-rose-600">
              {message}
            </p>
          )}
        </form>
      </main>
    );
  }

  // DASHBOARD
  return (
    <div className="min-h-screen">
      <header className="bg-slate-950 text-white px-6 py-4 flex items-center justify-between">
        <div>
          <div className="font-black tracking-widest text-teal-300">
            METRIQ
          </div>

          <div className="text-xs text-slate-300">
            Smart Digital Verification & Certification
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="text-right text-sm">
            <div>{user.name}</div>
            <div className="text-teal-300 text-xs">
              {user.role}
            </div>
          </div>

          <button
            onClick={logout}
            className="bg-slate-700 px-3 py-2 rounded-lg text-sm"
          >
            Logout
          </button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto p-5 md:p-8">
        {message && (
          <div className="bg-teal-50 border border-teal-200 text-teal-900 rounded-xl p-3 mb-5">
            {message}
          </div>
        )}

        {/* DASHBOARD STATISTICS */}
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-7">
          <Stat title="Instruments" value={instruments.length} />
          <Stat title="Applications" value={applications.length} />
          <Stat title="Certificates" value={certificates.length} />
        </section>

        {/* APPLICANT */}
        {user.role === "APPLICANT" && (
          <section className="grid lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-2xl p-6 shadow-sm">
              <h2 className="text-xl font-bold">
                Register an instrument
              </h2>

              <form
                onSubmit={addInstrument}
                className="grid gap-3 mt-4"
              >
                <Field
                  label="Instrument name"
                  value={instrumentName}
                  set={setInstrumentName}
                />

                <Field
                  label="Instrument type"
                  value={instrumentType}
                  set={setInstrumentType}
                />

                <Field
                  label="Serial number"
                  value={serial}
                  set={setSerial}
                />

                <Field
                  label="Manufacturer"
                  value={manufacturer}
                  set={setManufacturer}
                />

                <Field
                  label="Location"
                  value={location}
                  set={setLocation}
                />

                <button
                  type="submit"
                  className="bg-teal-700 text-white p-3 rounded-lg"
                >
                  Register instrument
                </button>
              </form>
            </div>

            <div className="bg-white rounded-2xl p-6 shadow-sm">
              <h2 className="text-xl font-bold">
                Apply for verification
              </h2>

              <select
                className="w-full border rounded-lg p-3 mt-4"
                value={selectedInstrument}
                onChange={(e) =>
                  setSelectedInstrument(Number(e.target.value))
                }
              >
                <option value={0}>Select instrument</option>

                {instruments.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.instrument_name} — {i.serial_number}
                  </option>
                ))}
              </select>

              <button
                disabled={!selectedInstrument}
                onClick={createApplication}
                className="bg-slate-900 disabled:opacity-40 text-white p-3 rounded-lg mt-3 w-full"
              >
                Submit verification application
              </button>

              <h3 className="font-semibold mt-7 mb-2">
                My instruments
              </h3>

              <Rows
                rows={instruments.map(
                  (i) => `${i.instrument_name} • ${i.serial_number}`
                )}
              />
            </div>
          </section>
        )}

        {/* APPLICATION TRACKING */}
        <section className="bg-white rounded-2xl p-6 shadow-sm mt-6">
          <div className="flex justify-between items-center gap-3">
            <h2 className="text-xl font-bold">
              Application tracking
            </h2>

            <button
              onClick={loadData}
              className="text-teal-700 text-sm font-semibold"
            >
              Refresh
            </button>
          </div>

          <div className="overflow-x-auto mt-4">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50">
                <tr>
                  <th className="p-3">ID</th>
                  <th className="p-3">Instrument ID</th>
                  <th className="p-3">Purpose</th>
                  <th className="p-3">Status</th>
                </tr>
              </thead>

              <tbody>
                {applications.map((a) => (
                  <tr key={a.id} className="border-t">
                    <td className="p-3">#{a.id}</td>
                    <td className="p-3">{a.instrument_id}</td>
                    <td className="p-3">{a.purpose}</td>
                    <td className="p-3">
                      <span className="bg-teal-50 text-teal-800 rounded-full px-3 py-1">
                        {a.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {applications.length === 0 && (
              <p className="text-slate-500 p-4">
                No applications yet.
              </p>
            )}
          </div>
        </section>

        {/* LMO DASHBOARD */}
        {(user.role === "LMO" || user.role === "ADMIN") && (
          <section className="bg-white rounded-2xl p-6 shadow-sm mt-6">
            <h2 className="text-xl font-bold">
              LMO review and decision
            </h2>

            <select
              className="border rounded-lg p-3 mt-4 w-full"
              value={selectedApp}
              onChange={(e) =>
                setSelectedApp(Number(e.target.value))
              }
            >
              <option value={0}>Select application</option>

              {applications.map((a) => (
                <option key={a.id} value={a.id}>
                  Application #{a.id} — {a.status}
                </option>
              ))}
            </select>

            <input
              className="border rounded-lg p-3 mt-3 w-full"
              value={gatcId}
              onChange={(e) => setGatcId(e.target.value)}
              placeholder="GATC user ID (demo GATC ID is 3)"
            />

            <input
              className="border rounded-lg p-3 mt-3 w-full"
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="Remarks"
            />

            <div className="flex flex-wrap gap-3 mt-4">
              <Action
                onClick={() => review("ASSIGN")}
                label="Assign to GATC"
              />

              <Action
                onClick={() => review("REJECT")}
                label="Reject"
                danger
              />

              <Action
                onClick={() => review("APPROVE")}
                label="Approve & issue certificate"
              />
            </div>
          </section>
        )}

        {/* GATC DASHBOARD */}
        {user.role === "GATC" && (
          <section className="bg-white rounded-2xl p-6 shadow-sm mt-6">
            <h2 className="text-xl font-bold">
              GATC inspection report
            </h2>

            <select
              className="border rounded-lg p-3 mt-4 w-full"
              value={selectedApp}
              onChange={(e) =>
                setSelectedApp(Number(e.target.value))
              }
            >
              <option value={0}>
                Select assigned application
              </option>

              {applications.map((a) => (
                <option key={a.id} value={a.id}>
                  Application #{a.id} — {a.status}
                </option>
              ))}
            </select>

            <select
              className="border rounded-lg p-3 mt-3 w-full"
              value={inspectionResult}
              onChange={(e) =>
                setInspectionResult(e.target.value)
              }
            >
              <option value="PASS">PASS</option>
              <option value="FAIL">FAIL</option>
            </select>

            <textarea
              className="border rounded-lg p-3 mt-3 w-full"
              rows={3}
              value={inspectionReport}
              onChange={(e) =>
                setInspectionReport(e.target.value)
              }
            />

            <button
              onClick={submitInspection}
              disabled={!selectedApp}
              className="bg-teal-700 text-white p-3 rounded-lg mt-3 disabled:opacity-40"
            >
              Submit inspection
            </button>
          </section>
        )}

        {/* DIGITAL CERTIFICATES */}
        <section className="bg-white rounded-2xl p-6 shadow-sm mt-6">
          <h2 className="text-xl font-bold">
            Digital certificates
          </h2>

          <div className="mt-4 space-y-3">
            {certificates.map((c) => (
              <div
                key={c.id}
                className="border rounded-xl p-4 flex flex-wrap items-center justify-between gap-3"
              >
                <div>
                  <div className="font-semibold">
                    {c.certificate_number}
                  </div>

                  <div className="text-sm text-slate-500">
                    Issued {c.issue_date} • Expires {c.expiry_date}
                  </div>

                  <a
                    className="text-sm text-teal-700 underline break-all"
                    href={c.verification_url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Public verification record
                  </a>
                </div>

                <button
                  onClick={() =>
                    downloadCertificate(
                      c.id,
                      c.certificate_number
                    )
                  }
                  className="bg-slate-900 text-white rounded-lg px-4 py-2"
                >
                  Download PDF
                </button>
              </div>
            ))}

            {certificates.length === 0 && (
              <p className="text-slate-500">
                No certificates issued yet. An LMO can approve an
                application after a PASS inspection.
              </p>
            )}
          </div>
        </section>

        <p className="text-xs text-slate-500 mt-8 text-center">
          MetriQ academic prototype • Demo data only • Formal
          certification remains with authorized authorities.
        </p>
      </main>
    </div>
  );
}

// REUSABLE COMPONENTS

function Stat({
  title,
  value,
}: {
  title: string;
  value: number;
}) {
  return (
    <div className="bg-white p-5 rounded-2xl shadow-sm">
      <div className="text-slate-500 text-sm">{title}</div>
      <div className="text-3xl font-black mt-1">{value}</div>
    </div>
  );
}

function Field({
  label,
  value,
  set,
}: {
  label: string;
  value: string;
  set: (v: string) => void;
}) {
  return (
    <label className="text-sm font-medium">
      {label}

      <input
        required
        className="w-full border rounded-lg p-3 mt-1"
        value={value}
        onChange={(e) => set(e.target.value)}
      />
    </label>
  );
}

function Rows({ rows }: { rows: string[] }) {
  return (
    <ul className="space-y-2 text-sm text-slate-600">
      {rows.map((r, i) => (
        <li key={i} className="border-b pb-2">
          {r}
        </li>
      ))}

      {rows.length === 0 && <li>Nothing added yet.</li>}
    </ul>
  );
}

function Action({
  onClick,
  label,
  danger = false,
}: {
  onClick: () => void;
  label: string;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`${
        danger ? "bg-rose-600" : "bg-teal-700"
      } text-white rounded-lg px-4 py-3`}
    >
      {label}
    </button>
  );
}
