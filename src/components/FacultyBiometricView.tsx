import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Clock,
  LogIn,
  LogOut,
  MapPin,
  Navigation,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import {
  DEFAULT_CHECKIN_TIME,
  DEFAULT_CHECKOUT_TIME,
  SCHOOL_CAMPUS_COORDS,
  verifyCampusGeofence,
} from "@/lib/biometric-geo";
import { formatAttendanceDateLabel, getLocalTodayIso } from "@/lib/erp-seed";
import { useErp } from "@/lib/erp-store";
import { readFileAsDataOrBlobUrl } from "@/lib/file-utils";
import { cn } from "@/lib/utils";
import { Button } from "./ui/button";

export function FacultyBiometricView() {
  const { facultyProfile, biometricRecords: rawRecords, punchBiometric } = useErp();
  const biometricRecords = useMemo(
    () => (Array.isArray(rawRecords) ? rawRecords : []),
    [rawRecords],
  );

  const todayIso = getLocalTodayIso();

  // Location verification state
  const [coords, setCoords] = useState<{ latitude: number; longitude: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);

  // Live photo capture state (webcam or file photo)
  const [photoUrl, setPhotoUrl] = useState<string>("");
  const [photoName, setPhotoName] = useState<string>("");
  const [cameraOpen, setCameraOpen] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // History filters: Academic Year & Month
  const academicYears = useMemo(
    () => Array.from(new Set(["2026–2027", ...biometricRecords.map((r) => r.academicYear)])),
    [biometricRecords],
  );
  const [filterAy, setFilterAy] = useState<string>("2026–2027");
  const [filterMonth, setFilterMonth] = useState<string>("ALL");

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        for (const track of streamRef.current.getTracks()) track.stop();
      }
    };
  }, []);

  const stopCamera = () => {
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) track.stop();
      streamRef.current = null;
    }
    setCameraOpen(false);
  };

  const startLiveCamera = async () => {
    setLocationError(null);
    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== "function"
    ) {
      toast.error("Live camera unavailable in this browser; please upload a live selfie photo.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user" },
      });
      streamRef.current = stream;
      setCameraOpen(true);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch {
      toast.error("Camera permission denied or unavailable; please upload a live photo instead.");
    }
  };

  const takeSnapshot = () => {
    const video = videoRef.current;
    if (!video) return;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth || 320;
    canvas.height = video.videoHeight || 240;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
      setPhotoUrl(dataUrl);
      setPhotoName("live_camera_capture.jpg");
      stopCamera();
      toast.success("Live verification photo captured");
    }
  };

  const handleVerifyLiveGps = () => {
    setLocationError(null);
    if (
      typeof navigator === "undefined" ||
      !navigator.geolocation ||
      typeof navigator.geolocation.getCurrentPosition !== "function"
    ) {
      setLocationError("Browser GPS unavailable; use a campus preset or enter coordinates.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
        });
        setLocating(false);
        const res = verifyCampusGeofence(pos.coords.latitude, pos.coords.longitude);
        if (res.withinFence) {
          toast.success(`Location verified (${res.distanceMeters}m from school campus)`);
        } else {
          toast.error(
            `Outside permitted ${res.radiusMeters}m campus radius (${res.distanceMeters}m away)`,
          );
        }
      },
      (err) => {
        setLocating(false);
        setLocationError(
          err.message || "Could not fetch GPS position. Allow location access or test preset.",
        );
      },
      { enableHighAccuracy: true, timeout: 8000 },
    );
  };

  const geofenceStatus = useMemo(() => {
    if (!coords) return null;
    return verifyCampusGeofence(coords.latitude, coords.longitude);
  }, [coords]);

  const canPunch = Boolean(geofenceStatus?.withinFence && photoUrl);

  const todayRecord = useMemo(
    () =>
      biometricRecords.find((r) => r.date === todayIso && r.empId === facultyProfile.empId) ?? null,
    [biometricRecords, facultyProfile.empId, todayIso],
  );

  const handlePunch = (punchType: "checkIn" | "checkOut") => {
    if (!coords) {
      toast.error("Verify your GPS location before punching attendance");
      return;
    }
    if (!photoUrl) {
      toast.error("Capture or attach a live verification photo first");
      return;
    }
    const res = punchBiometric({
      punchType,
      latitude: coords.latitude,
      longitude: coords.longitude,
      photoUrl,
    });
    if (!res.ok) {
      toast.error(res.reason ?? "Location outside 40m radius");
      return;
    }
    setPhotoUrl("");
    setPhotoName("");
    toast.success(
      `${punchType === "checkIn" ? "Check-In" : "Check-Out"} recorded (${res.distanceMeters}m from school)`,
    );
  };

  const availableMonths = useMemo(() => {
    const months = new Set<string>();
    for (const r of biometricRecords) {
      if (filterAy !== "ALL" && r.academicYear !== filterAy) continue;
      months.add(r.monthKey);
    }
    return Array.from(months).sort((a, b) => b.localeCompare(a));
  }, [biometricRecords, filterAy]);

  const filteredRecords = useMemo(
    () =>
      biometricRecords
        .filter((r) => {
          if (filterAy !== "ALL" && r.academicYear !== filterAy) return false;
          if (filterMonth !== "ALL" && r.monthKey !== filterMonth) return false;
          return true;
        })
        .sort((a, b) => b.date.localeCompare(a.date)),
    [biometricRecords, filterAy, filterMonth],
  );

  const reportSummary = useMemo(() => {
    let present = 0;
    let absent = 0;
    let leave = 0;
    for (const r of filteredRecords) {
      if (r.status === "Present") present += 1;
      else if (r.status === "Absent") absent += 1;
      else if (r.status === "Leave") leave += 1;
    }
    return { present, absent, leave };
  }, [filteredRecords]);

  return (
    <div className="space-y-4 min-w-0">
      {/* Default Timings & Geofence Card */}
      <div className="min-w-0 rounded-2xl border border-border bg-surface p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 shrink-0 text-primary" />
            <div>
              <h2 className="font-display text-base sm:text-lg font-bold">
                Biometric Geo-Attendance
              </h2>
              <p className="text-xs text-muted-foreground">
                Must be within {SCHOOL_CAMPUS_COORDS.radiusMeters}m of school with live photo
              </p>
            </div>
          </div>
          <span className="rounded-full bg-kpi-sky px-2.5 py-0.5 text-[11px] font-bold text-primary">
            Max Radius: {SCHOOL_CAMPUS_COORDS.radiusMeters}m
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="rounded-xl bg-kpi-mint/60 p-3">
            <p className="text-[11px] font-medium text-muted-foreground">Default Check-In</p>
            <p className="font-display text-base font-bold text-status-present">
              {DEFAULT_CHECKIN_TIME}
            </p>
          </div>
          <div className="rounded-xl bg-kpi-sky/70 p-3">
            <p className="text-[11px] font-medium text-muted-foreground">Default Check-Out</p>
            <p className="font-display text-base font-bold text-primary">{DEFAULT_CHECKOUT_TIME}</p>
          </div>
        </div>

        {/* Step 1: GPS Location Verification */}
        <div className="rounded-xl border border-border bg-background/50 p-3 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold">
              <MapPin className="h-3.5 w-3.5 text-primary" />
              1. Verify School Location ({SCHOOL_CAMPUS_COORDS.latitude.toFixed(4)},{" "}
              {SCHOOL_CAMPUS_COORDS.longitude.toFixed(4)})
            </span>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={handleVerifyLiveGps}
              disabled={locating}
            >
              <Navigation className="mr-1.5 h-3.5 w-3.5 text-primary" />
              {locating ? "Locating..." : "Verify Live GPS"}
            </Button>
            <button
              type="button"
              onClick={() => {
                setLocationError(null);
                setCoords({ latitude: 17.43266, longitude: 78.40715 });
              }}
              className="rounded-lg border border-border bg-surface px-2.5 py-1.5 text-[11px] font-semibold hover:bg-accent"
            >
              Campus Gate GPS (~9m)
            </button>
            <button
              type="button"
              onClick={() => {
                setLocationError(null);
                setCoords({ latitude: 17.4342, longitude: 78.4071 });
              }}
              className="rounded-lg border border-border bg-surface px-2.5 py-1.5 text-[11px] font-semibold text-destructive hover:bg-destructive/5"
            >
              Test Outside 40m (~178m)
            </button>
          </div>

          {locationError && <p className="text-xs font-medium text-destructive">{locationError}</p>}

          {geofenceStatus ? (
            <div
              className={cn(
                "flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold",
                geofenceStatus.withinFence
                  ? "bg-kpi-mint text-status-present"
                  : "bg-destructive/10 text-destructive",
              )}
            >
              {geofenceStatus.withinFence ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              ) : (
                <AlertTriangle className="h-4 w-4 shrink-0" />
              )}
              <span>
                {geofenceStatus.withinFence
                  ? `Within ${geofenceStatus.radiusMeters}m campus boundary (${geofenceStatus.distanceMeters}m away) — Ready for punch`
                  : `Blocked: ${geofenceStatus.distanceMeters}m away (exceeds ${geofenceStatus.radiusMeters}m campus limit)`}
              </span>
            </div>
          ) : (
            <p className="text-[11px] text-muted-foreground">
              Location not verified yet. Verify GPS within {SCHOOL_CAMPUS_COORDS.radiusMeters}m to
              unlock attendance punch.
            </p>
          )}
        </div>

        {/* Step 2: Live Photo Capture */}
        <div className="rounded-xl border border-border bg-background/50 p-3 space-y-2.5">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold">
            <Camera className="h-3.5 w-3.5 text-primary" />
            2. Live Photo Verification (Required for Check-In & Check-Out)
          </span>

          <div className="flex flex-wrap items-center gap-2">
            {!cameraOpen ? (
              <Button type="button" size="sm" variant="outline" onClick={startLiveCamera}>
                <Camera className="mr-1.5 h-3.5 w-3.5 text-primary" />
                Start Live Camera
              </Button>
            ) : (
              <Button type="button" size="sm" onClick={takeSnapshot}>
                Capture Snapshot
              </Button>
            )}

            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs font-semibold hover:bg-accent">
              <Upload className="h-3.5 w-3.5 text-primary" />
              <span>{photoName ? photoName : "Capture / Upload Photo"}</span>
              <input
                aria-label="Capture biometric verification photo"
                type="file"
                accept="image/*"
                capture="user"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  readFileAsDataOrBlobUrl(file, ({ name, url }) => {
                    setPhotoName(name);
                    setPhotoUrl(url);
                  });
                }}
              />
            </label>
          </div>

          {cameraOpen && (
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="h-44 w-full max-w-xs rounded-xl border border-border bg-black object-cover"
            />
          )}

          {photoUrl && (
            <div className="flex items-center gap-3">
              <img
                src={photoUrl}
                alt="Live biometric verification preview"
                className="h-16 w-20 rounded-lg border border-border object-cover"
              />
              <span className="text-xs font-semibold text-status-present">
                Live photo ready ({photoName})
              </span>
            </div>
          )}
        </div>

        {/* Step 3: Punch Check-In & Check-Out Buttons */}
        <div className="grid grid-cols-2 gap-2">
          <Button
            type="button"
            disabled={!canPunch}
            onClick={() => handlePunch("checkIn")}
            className="h-auto min-h-10 py-2 text-xs font-bold whitespace-normal text-center"
          >
            <LogIn className="mr-1.5 h-4 w-4 shrink-0" />
            Check-In Punch
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={!canPunch}
            onClick={() => handlePunch("checkOut")}
            className="h-auto min-h-10 py-2 text-xs font-bold whitespace-normal text-center"
          >
            <LogOut className="mr-1.5 h-4 w-4 shrink-0" />
            Check-Out Punch
          </Button>
        </div>

        {/* Today's Separate Check-In / Check-Out Status */}
        {todayRecord && (
          <div className="grid gap-2 sm:grid-cols-2 border-t border-border pt-2.5 text-xs">
            <div className="rounded-xl bg-secondary/45 p-2.5 flex items-center gap-2.5">
              {todayRecord.checkIn ? (
                <>
                  <img
                    src={todayRecord.checkIn.photoUrl}
                    alt="Today check-in verification"
                    className="h-10 w-10 rounded-lg object-cover shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="font-bold text-status-present">
                      Checked In: {todayRecord.checkIn.time}
                    </p>
                    <p className="text-[11px] text-muted-foreground truncate">
                      {todayRecord.checkIn.latitude}, {todayRecord.checkIn.longitude} (
                      {todayRecord.checkIn.distanceMeters}m)
                    </p>
                  </div>
                </>
              ) : (
                <p className="text-muted-foreground">Check-In not punched today</p>
              )}
            </div>
            <div className="rounded-xl bg-secondary/45 p-2.5 flex items-center gap-2.5">
              {todayRecord.checkOut ? (
                <>
                  <img
                    src={todayRecord.checkOut.photoUrl}
                    alt="Today check-out verification"
                    className="h-10 w-10 rounded-lg object-cover shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="font-bold text-primary">
                      Checked Out: {todayRecord.checkOut.time}
                    </p>
                    <p className="text-[11px] text-muted-foreground truncate">
                      {todayRecord.checkOut.latitude}, {todayRecord.checkOut.longitude} (
                      {todayRecord.checkOut.distanceMeters}m)
                    </p>
                  </div>
                </>
              ) : (
                <p className="text-muted-foreground">Check-Out not punched today</p>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Attendance History & Reports (Month-Wise & Academic-Year-Wise) */}
      <div className="min-w-0 rounded-2xl border border-border bg-surface p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-base font-bold">Attendance History & Reports</h3>
          <span className="rounded-full bg-secondary px-2.5 py-0.5 text-xs font-semibold">
            {filteredRecords.length} Records
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="min-w-0 space-y-1">
            <label
              htmlFor="bio-filter-ay"
              className="block text-[11px] font-medium text-muted-foreground"
            >
              Academic Year
            </label>
            <select
              id="bio-filter-ay"
              value={filterAy}
              onChange={(e) => {
                setFilterAy(e.target.value);
                setFilterMonth("ALL");
              }}
              className="h-9 w-full min-w-0 max-w-full rounded-xl border border-border bg-background px-2 text-xs font-semibold"
            >
              <option value="ALL">All Academic Years</option>
              {academicYears.map((ay) => (
                <option key={ay} value={ay}>
                  {ay}
                </option>
              ))}
            </select>
          </div>
          <div className="min-w-0 space-y-1">
            <label
              htmlFor="bio-filter-month"
              className="block text-[11px] font-medium text-muted-foreground"
            >
              Month
            </label>
            <select
              id="bio-filter-month"
              value={filterMonth}
              onChange={(e) => setFilterMonth(e.target.value)}
              className="h-9 w-full min-w-0 max-w-full rounded-xl border border-border bg-background px-2 text-xs font-semibold"
            >
              <option value="ALL">All Months</option>
              {availableMonths.map((mk) => (
                <option key={mk} value={mk}>
                  {mk}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Totals: Present, Absent, Leave */}
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded-xl bg-kpi-mint p-2.5">
            <p className="text-[11px] text-muted-foreground">Days Present</p>
            <p className="font-display text-lg font-extrabold text-status-present">
              {reportSummary.present}
            </p>
          </div>
          <div className="rounded-xl bg-destructive/10 p-2.5">
            <p className="text-[11px] text-muted-foreground">Days Absent</p>
            <p className="font-display text-lg font-extrabold text-destructive">
              {reportSummary.absent}
            </p>
          </div>
          <div className="rounded-xl bg-kpi-peach p-2.5">
            <p className="text-[11px] text-muted-foreground">Leaves Taken</p>
            <p className="font-display text-lg font-extrabold text-status-leave">
              {reportSummary.leave}
            </p>
          </div>
        </div>

        {filteredRecords.length === 0 ? (
          <p className="text-xs text-muted-foreground text-center py-4">
            No biometric records for selected academic year / month.
          </p>
        ) : (
          <div className="space-y-2.5">
            {filteredRecords.map((rec) => (
              <div
                key={rec.id}
                className="min-w-0 rounded-xl border border-border bg-background/40 p-3 space-y-2 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-bold text-sm">{formatAttendanceDateLabel(rec.date)}</p>
                    <p className="text-[11px] text-muted-foreground">
                      AY {rec.academicYear} • {rec.monthKey}
                    </p>
                  </div>
                  <span
                    className={cn(
                      "rounded-full px-2.5 py-0.5 text-[11px] font-bold",
                      rec.status === "Present"
                        ? "bg-kpi-mint text-status-present"
                        : rec.status === "Leave"
                          ? "bg-kpi-peach text-status-leave"
                          : "bg-destructive/10 text-destructive",
                    )}
                  >
                    {rec.status}
                  </span>
                </div>

                {rec.remarks && <p className="text-[11px] text-muted-foreground">{rec.remarks}</p>}

                {(rec.checkIn || rec.checkOut) && (
                  <div className="grid gap-2 sm:grid-cols-2">
                    {rec.checkIn && (
                      <div className="flex items-center gap-2 rounded-lg bg-secondary/45 p-2">
                        <img
                          src={rec.checkIn.photoUrl}
                          alt={`Check-in photo ${rec.date}`}
                          className="h-10 w-10 rounded-md object-cover shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="font-semibold text-status-present">
                            In: {rec.checkIn.time}
                          </p>
                          <p className="text-[10px] text-muted-foreground truncate">
                            {rec.checkIn.latitude}, {rec.checkIn.longitude} (
                            {rec.checkIn.distanceMeters}m)
                          </p>
                        </div>
                      </div>
                    )}
                    {rec.checkOut && (
                      <div className="flex items-center gap-2 rounded-lg bg-secondary/45 p-2">
                        <img
                          src={rec.checkOut.photoUrl}
                          alt={`Check-out photo ${rec.date}`}
                          className="h-10 w-10 rounded-md object-cover shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="font-semibold text-primary">Out: {rec.checkOut.time}</p>
                          <p className="text-[10px] text-muted-foreground truncate">
                            {rec.checkOut.latitude}, {rec.checkOut.longitude} (
                            {rec.checkOut.distanceMeters}m)
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
