import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  FormControl,
  Select,
  MenuItem,
  TextField,
  Typography,
  Box,
  InputLabel,
  Alert,
  Checkbox,
  FormControlLabel,
  IconButton,
} from "@mui/material";

import AttachFileRoundedIcon from "@mui/icons-material/AttachFileRounded";

const formatRupiah = (value) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(Number(value || 0));

function ExpenseRow({
  label,
  amount,
  file,
  onAmount,
  onFile,
  labelStyle,
  inputStyle,
}) {
  return (
    <Box>
      <Typography sx={labelStyle}>{label}</Typography>
      <Box sx={{ display: "flex", gap: 1, alignItems: "center" }}>
        <TextField
          fullWidth
          type="text"
          inputProps={{ inputMode: "numeric" }}
          placeholder="0"
          value={
            amount === "" || amount == null
              ? ""
              : Number(amount).toLocaleString("id-ID")
          }
          onChange={(e) => {
            const digits = e.target.value
              .replace(/\D/g, "")
              .replace(/^0+(?=\d)/, "");
            onAmount(digits);
          }}
          InputProps={{
            startAdornment: (
              <Typography sx={{ mr: 1, color: "text.secondary", fontSize: 14 }}>
                Rp
              </Typography>
            ),
          }}
          sx={inputStyle}
        />
        <IconButton
          component="label"
          title="Lampirkan bukti"
          color={file ? "primary" : "default"}
          sx={{
            width: 48,
            height: 48,
            flexShrink: 0,
            border: 1,
            borderRadius: 1,
            borderColor: file ? "primary.main" : "divider",
          }}
        >
          <AttachFileRoundedIcon fontSize="small" />
          <input
            hidden
            type="file"
            accept=".pdf,.jpg,.jpeg,.png"
            onChange={(e) => {
              if (e.target.files?.length) onFile(e.target.files[0]);
              e.target.value = "";
            }}
          />
        </IconButton>
      </Box>
      {file && (
        <Typography
          variant="caption"
          color="text.secondary"
          display="block"
          noWrap
          sx={{ mt: 0.5 }}
        >
          {file.name}
        </Typography>
      )}
    </Box>
  );
}

export default function LeaveDialog({
  open,
  onClose,
  cutiType,
  setCutiType,
  leaveType,
  leaveTypes = [],
  leaveTypeId,
  setLeaveTypeId,
  setLeaveType,
  startDate,
  setStartDate,
  endDate,
  setEndDate,
  startTime,
  setStartTime,
  endTime,
  setEndTime,
  reason,
  setReason,
  attachment,
  setAttachment,
  loading,
  onSubmit,
  selectedLeaveDays = 0,
  maxLeaveDays = 0,
  isSpecialLeave = false,
  isLeaveExceeded = false,
  submitError = "",
  setSubmitError,
  businessTrip = {
    tripTiming: "PRE_TRIP",
    destination: "",
    departureDate: "",
    returnDate: "",
    transportEstimate: "",
    hrDeterminesAccommodation: false,
    accommodationName: "",
    hotelRate: "",
    fnbRate: "",
    transportAmount: "",
    transportFile: null,
    hotelAmount: "",
    hotelFile: null,
    fnbAmount: "",
    fnbFile: null,
  },
  setBusinessTrip,
  businessTripContext,
}) {
  const isOvertime = leaveType === "LEMBUR";
  const isPermission = leaveType === "IZIN";
  const isCuti = leaveType === "CUTI";
  const isBusinessTrip = leaveType === "BUSINESS_TRIP";

  const labelStyle = {
    mb: 1,
    fontSize: 14,
    fontWeight: 600,
  };

  const inputStyle = {
    "& .MuiInputBase-root": {
      minHeight: 48,
    },
  };

  const updateBusinessTrip = (field, value) => {
    setBusinessTrip?.((previous) => ({
      ...previous,
      [field]: value,
    }));
  };

  const resetForm = (value) => {
    setLeaveType(value);

    setSubmitError?.("");
    setStartDate("");
    setEndDate("");
    setReason("");
    setAttachment(null);

    setStartTime?.("");
    setEndTime?.("");
    setCutiType?.("TAHUNAN");

    setBusinessTrip?.({
      tripTiming: "PRE_TRIP",
      destination: "",
      departureDate: "",
      returnDate: "",
      transportEstimate: "",
      hrDeterminesAccommodation: false,
      accommodationName: "",
      hotelRate: "",
      fnbRate: "",
      transportAmount: "",
      transportFile: null,
      hotelAmount: "",
      hotelFile: null,
      fnbAmount: "",
      fnbFile: null,
    });
  };

  const tripDeparture = businessTrip?.departureDate || "";
  const tripReturn = businessTrip?.returnDate || "";

  const tripDays =
    tripDeparture && tripReturn && tripReturn >= tripDeparture
      ? Math.round(
          (new Date(`${tripReturn}T00:00:00`) -
            new Date(`${tripDeparture}T00:00:00`)) /
            86400000,
        ) + 1
      : 0;

  const hotelNights = Math.max(0, tripDays - 1);
  const isPostTrip = businessTrip?.tripTiming === "POST_TRIP";

  // Tanggal hari ini (WIB) dan batas 7 hari ke belakang, format YYYY-MM-DD
  const todayStr = new Date().toLocaleDateString("en-CA", {
    timeZone: "Asia/Jakarta",
  });
  const minReturnPost = (() => {
    const d = new Date(`${todayStr}T00:00:00`);
    d.setDate(d.getDate() - 7);
    return d.toLocaleDateString("en-CA");
  })();

  const postTripDateInvalid =
    isPostTrip &&
    Boolean(tripReturn) &&
    (tripReturn > todayStr || tripReturn < minReturnPost);

  const postTripItems = [
    {
      amount: businessTrip?.transportAmount,
      file: businessTrip?.transportFile,
    },
    { amount: businessTrip?.hotelAmount, file: businessTrip?.hotelFile },
    { amount: businessTrip?.fnbAmount, file: businessTrip?.fnbFile },
  ];

  const postTripTotal = postTripItems.reduce(
    (sum, item) => sum + (Number(item.amount) || 0),
    0,
  );

  // Field kosong dianggap 0. Biaya > 0 tetap wajib ada bukti.
  const postTripExpenseInvalid =
    isPostTrip &&
    (postTripItems.some((item) => Number(item.amount || 0) > 0 && !item.file) ||
      postTripTotal <= 0);

  return (
    <Dialog
      open={open}
      onClose={loading ? undefined : onClose}
      fullWidth
      maxWidth="sm"
    >
      <DialogTitle>Request</DialogTitle>

      <DialogContent>
        <Box sx={{ mt: 1 }}>
          <Typography sx={labelStyle}>Request Type</Typography>

          <FormControl fullWidth>
            <Select
              value={leaveType}
              onChange={(e) => resetForm(e.target.value)}
            >
              <MenuItem value="SAKIT">Sick Leave</MenuItem>
              <MenuItem value="IZIN">Permission</MenuItem>
              <MenuItem value="CUTI">Leave</MenuItem>
              <MenuItem value="LEMBUR">Overtime</MenuItem>
              <MenuItem value="BUSINESS_TRIP">Business Trip</MenuItem>
            </Select>
          </FormControl>
        </Box>

        {submitError && (
          <Alert
            severity="error"
            sx={{ mt: 2 }}
            onClose={() => setSubmitError?.("")}
          >
            {submitError}
          </Alert>
        )}

        {isCuti && (
          <FormControl fullWidth sx={{ mt: 2 }}>
            <InputLabel>Leave Type</InputLabel>

            <Select
              value={leaveTypeId || ""}
              label="Leave Type"
              onChange={(e) => setLeaveTypeId(e.target.value)}
            >
              {leaveTypes.map((item) => (
                <MenuItem key={item.id} value={String(item.id)}>
                  {item.name}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        )}

        {isCuti && isSpecialLeave && (
          <Alert severity={isLeaveExceeded ? "error" : "info"} sx={{ mt: 2 }}>
            <Typography variant="body2" fontWeight={700}>
              {
                leaveTypes.find(
                  (item) => String(item.id) === String(leaveTypeId),
                )?.name
              }
            </Typography>

            <Typography variant="body2">
              Maximum: {maxLeaveDays} working days
            </Typography>

            <Typography variant="body2">
              Selected: {selectedLeaveDays} working days
            </Typography>

            {isLeaveExceeded && (
              <Typography variant="body2" fontWeight={600} sx={{ mt: 1 }}>
                Exceeds the maximum by {selectedLeaveDays - maxLeaveDays}{" "}
                working days.
              </Typography>
            )}
          </Alert>
        )}

        {isBusinessTrip ? (
          <>
            <Box sx={{ mt: 2 }}>
              <Typography sx={labelStyle}>Jenis Pengajuan</Typography>
              <FormControl fullWidth>
                <Select
                  value={businessTrip?.tripTiming || "PRE_TRIP"}
                  onChange={(e) => {
                    const value = e.target.value;
                    setBusinessTrip?.((previous) => ({
                      ...previous,
                      tripTiming: value,
                      departureDate: "",
                      returnDate: "",
                      hrDeterminesAccommodation:
                        value === "POST_TRIP"
                          ? false
                          : previous.hrDeterminesAccommodation,
                    }));
                  }}
                >
                  <MenuItem value="PRE_TRIP">Sebelum perjalanan</MenuItem>
                  <MenuItem value="POST_TRIP">
                    Sesudah perjalanan (reimburse)
                  </MenuItem>
                </Select>
              </FormControl>
            </Box>

            <Alert severity="info" sx={{ mt: 2 }}>
              {isPostTrip
                ? "Reimburse diajukan maksimal 7 hari setelah tanggal pulang dan melalui approval atasan, HR, Director, dan Finance. Dana ditransfer sesuai bukti pengeluaran setelah seluruh approval selesai."
                : "Business Trip akan melalui approval atasan, HR, Director, dan Finance. Dana perjalanan dicairkan setelah seluruh approval selesai."}
            </Alert>

            <Box sx={{ mt: 2 }}>
              <Typography sx={labelStyle}>Destination</Typography>
              <TextField
                fullWidth
                placeholder="Contoh: Bandung, Jawa Barat"
                value={businessTrip?.destination || ""}
                onChange={(e) =>
                  updateBusinessTrip("destination", e.target.value)
                }
                sx={inputStyle}
              />
            </Box>

            <Box
              sx={{
                mt: 2,
                display: "grid",
                gridTemplateColumns: {
                  xs: "1fr",
                  sm: "1fr 1fr",
                },
                gap: 2,
              }}
            >
              <Box>
                <Typography sx={labelStyle}>Departure Date</Typography>
                <TextField
                  fullWidth
                  type="date"
                  value={tripDeparture}
                  inputProps={{ max: isPostTrip ? todayStr : undefined }}
                  onChange={(e) =>
                    updateBusinessTrip("departureDate", e.target.value)
                  }
                  sx={inputStyle}
                  InputLabelProps={{ shrink: true }}
                />
              </Box>

              <Box>
                <Typography sx={labelStyle}>Return Date</Typography>
                <TextField
                  fullWidth
                  type="date"
                  value={tripReturn}
                  inputProps={{
                    min: isPostTrip
                      ? tripDeparture && tripDeparture > minReturnPost
                        ? tripDeparture
                        : minReturnPost
                      : tripDeparture || undefined,
                    max: isPostTrip ? todayStr : undefined,
                  }}
                  error={postTripDateInvalid}
                  helperText={
                    postTripDateInvalid
                      ? "Tanggal pulang harus antara 7 hari terakhir dan hari ini."
                      : ""
                  }
                  onChange={(e) =>
                    updateBusinessTrip("returnDate", e.target.value)
                  }
                  sx={inputStyle}
                  InputLabelProps={{ shrink: true }}
                />
              </Box>
            </Box>

            {!isPostTrip && (
              <>
                <Box sx={{ mt: 2 }}>
                  <FormControlLabel
                    control={
                      <Checkbox
                        checked={Boolean(
                          businessTrip?.hrDeterminesAccommodation,
                        )}
                        onChange={(e) =>
                          updateBusinessTrip(
                            "hrDeterminesAccommodation",
                            e.target.checked,
                          )
                        }
                      />
                    }
                    label="Set by HRD"
                  />
                  <Typography
                    sx={{ fontSize: 10 }}
                    color="text.secondary"
                    display="block"
                  >
                    Centang jika hotel dan uang makan ditentukan oleh HRD.
                  </Typography>
                </Box>

                {!businessTrip?.hrDeterminesAccommodation && (
                  <Box sx={{ mt: 1, display: "grid", gap: 2 }}>
                    <Box>
                      <Typography sx={labelStyle}>
                        Nama Penginapan / Hotel
                      </Typography>
                      <TextField
                        fullWidth
                        placeholder="Masukkan nama hotel atau penginapan"
                        value={businessTrip?.accommodationName || ""}
                        onChange={(e) =>
                          updateBusinessTrip(
                            "accommodationName",
                            e.target.value,
                          )
                        }
                        sx={inputStyle}
                      />
                    </Box>

                    <Box
                      sx={{
                        display: "grid",
                        gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" },
                        gap: 2,
                      }}
                    >
                      <Box>
                        <Typography sx={labelStyle}>
                          Harga Penginapan / Malam (Rp)
                        </Typography>
                        <TextField
                          fullWidth
                          type="number"
                          inputProps={{ min: 0 }}
                          placeholder="Contoh: 450000"
                          value={businessTrip?.hotelRate ?? ""}
                          onChange={(e) =>
                            updateBusinessTrip("hotelRate", e.target.value)
                          }
                          sx={inputStyle}
                        />
                      </Box>
                      <Box>
                        <Typography sx={labelStyle}>
                          Uang Makan / Hari (Rp)
                        </Typography>
                        <TextField
                          fullWidth
                          type="number"
                          inputProps={{ min: 0 }}
                          placeholder="Contoh: 75000"
                          value={businessTrip?.fnbRate ?? ""}
                          onChange={(e) =>
                            updateBusinessTrip("fnbRate", e.target.value)
                          }
                          sx={inputStyle}
                        />
                      </Box>
                    </Box>
                  </Box>
                )}

                {businessTrip?.hrDeterminesAccommodation && (
                  <Alert severity="info" sx={{ mt: 2 }}>
                    Data penginapan dan uang makan akan diisi oleh HRD sebelum
                    pengajuan disetujui.
                  </Alert>
                )}

                {tripDays > 0 && (
                  <Alert severity="info" sx={{ mt: 2 }}>
                    <Typography variant="body2">
                      Duration: <b>{tripDays} days</b>
                    </Typography>
                    <Typography variant="body2">
                      Hotel nights: <b>{hotelNights} nights</b>
                    </Typography>
                    {!businessTrip?.hrDeterminesAccommodation ? (
                      <>
                        <Typography variant="body2">
                          Hotel: <b>{businessTrip?.accommodationName || "-"}</b>
                        </Typography>
                        <Typography variant="body2">
                          Hotel rate:{" "}
                          <b>{formatRupiah(businessTrip?.hotelRate)}/night</b>
                        </Typography>
                        <Typography variant="body2">
                          F&B allowance:{" "}
                          <b>{formatRupiah(businessTrip?.fnbRate)}/day</b>
                        </Typography>
                      </>
                    ) : (
                      <Typography variant="body2">
                        Tarif hotel dan uang makan akan ditentukan HRD.
                      </Typography>
                    )}
                    <Typography variant="body2" sx={{ mt: 1 }}>
                      Estimasi dihitung berdasarkan durasi perjalanan dan tarif
                      yang diisi.
                    </Typography>
                  </Alert>
                )}
              </>
            )}

            {isPostTrip && (
              <Box sx={{ mt: 2, display: "grid", gap: 2 }}>
                <Box>
                  <Typography sx={labelStyle}>
                    Nama Penginapan / Hotel (opsional)
                  </Typography>
                  <TextField
                    fullWidth
                    placeholder="Kosongkan jika tidak menginap"
                    value={businessTrip?.accommodationName || ""}
                    onChange={(e) =>
                      updateBusinessTrip("accommodationName", e.target.value)
                    }
                    sx={inputStyle}
                  />
                </Box>

                <ExpenseRow
                  label="Transportasi (Rp)"
                  amount={businessTrip?.transportAmount}
                  file={businessTrip?.transportFile}
                  onAmount={(v) => updateBusinessTrip("transportAmount", v)}
                  onFile={(f) => updateBusinessTrip("transportFile", f)}
                  labelStyle={labelStyle}
                  inputStyle={inputStyle}
                />
                <ExpenseRow
                  label="Hotel (Rp)"
                  amount={businessTrip?.hotelAmount}
                  file={businessTrip?.hotelFile}
                  onAmount={(v) => updateBusinessTrip("hotelAmount", v)}
                  onFile={(f) => updateBusinessTrip("hotelFile", f)}
                  labelStyle={labelStyle}
                  inputStyle={inputStyle}
                />
                <ExpenseRow
                  label="Makan (Rp)"
                  amount={businessTrip?.fnbAmount}
                  file={businessTrip?.fnbFile}
                  onAmount={(v) => updateBusinessTrip("fnbAmount", v)}
                  onFile={(f) => updateBusinessTrip("fnbFile", f)}
                  labelStyle={labelStyle}
                  inputStyle={inputStyle}
                />

                <Alert severity="info">
                  <Typography variant="body2">
                    Total reimburse: <b>{formatRupiah(postTripTotal)}</b>
                  </Typography>
                  <Typography variant="body2">
                    Isi 0 jika tidak ada biaya. Setiap biaya di atas 0 wajib
                    dilampiri bukti (PDF/JPG/PNG).
                  </Typography>
                </Alert>
              </Box>
            )}

            <Box sx={{ mt: 2 }}>
              <Typography sx={labelStyle}>Purpose of Business Trip</Typography>
              <TextField
                fullWidth
                multiline
                rows={4}
                placeholder="Explain the purpose and activities of this trip..."
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
            </Box>
          </>
        ) : isOvertime ? (
          <>
            <Box sx={{ mt: 2 }}>
              <Typography sx={labelStyle}>Overtime Date</Typography>
              <TextField
                fullWidth
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                sx={inputStyle}
              />
            </Box>

            <Box
              sx={{
                mt: 2,
                display: "grid",
                gridTemplateColumns: {
                  xs: "1fr",
                  sm: "1fr 1fr",
                },
                gap: 2,
              }}
            >
              <Box>
                <Typography sx={labelStyle}>Start Time</Typography>
                <TextField
                  fullWidth
                  type="time"
                  value={startTime || ""}
                  onChange={(e) => setStartTime(e.target.value)}
                  sx={inputStyle}
                />
              </Box>

              <Box>
                <Typography sx={labelStyle}>End Time</Typography>
                <TextField
                  fullWidth
                  type="time"
                  value={endTime || ""}
                  onChange={(e) => setEndTime(e.target.value)}
                  sx={inputStyle}
                />
              </Box>
            </Box>

            <Box sx={{ mt: 2 }}>
              <TextField
                fullWidth
                multiline
                rows={4}
                label="Work / Overtime Reason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
            </Box>
          </>
        ) : (
          <>
            {isPermission ? (
              <>
                <Box sx={{ mt: 2 }}>
                  <Typography sx={labelStyle}>Permission Date</Typography>
                  <TextField
                    fullWidth
                    type="date"
                    value={startDate}
                    onChange={(e) => {
                      setStartDate(e.target.value);
                      setEndDate(e.target.value);
                    }}
                    sx={inputStyle}
                  />
                </Box>

                <Box
                  sx={{
                    mt: 2,
                    display: "grid",
                    gridTemplateColumns: {
                      xs: "1fr",
                      sm: "1fr 1fr",
                    },
                    gap: 2,
                  }}
                >
                  <Box>
                    <Typography sx={labelStyle}>Start Time</Typography>
                    <TextField
                      fullWidth
                      type="time"
                      value={startTime || ""}
                      onChange={(e) => setStartTime(e.target.value)}
                      sx={inputStyle}
                    />
                  </Box>

                  <Box>
                    <Typography sx={labelStyle}>End Time</Typography>
                    <TextField
                      fullWidth
                      type="time"
                      value={endTime || ""}
                      onChange={(e) => setEndTime(e.target.value)}
                      sx={inputStyle}
                    />
                  </Box>
                </Box>
              </>
            ) : (
              <>
                <Box sx={{ mt: 2 }}>
                  <Typography sx={labelStyle}>Start Date</Typography>
                  <TextField
                    fullWidth
                    type="date"
                    value={startDate}
                    onChange={(e) => {
                      setStartDate(e.target.value);
                      if (!endDate) setEndDate(e.target.value);
                    }}
                    sx={inputStyle}
                  />
                </Box>

                <Box sx={{ mt: 2 }}>
                  <Typography sx={labelStyle}>End Date</Typography>
                  <TextField
                    fullWidth
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    sx={inputStyle}
                  />
                </Box>
              </>
            )}

            <Box sx={{ mt: 2 }}>
              <TextField
                fullWidth
                multiline
                rows={4}
                label="Reason"
                placeholder="Enter a reason for your request..."
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
            </Box>

            <Box sx={{ mt: 2 }}>
              <Button
                fullWidth
                variant="outlined"
                component="label"
                startIcon={<AttachFileRoundedIcon />}
                sx={{
                  height: 50,
                  borderStyle: "dashed",
                }}
              >
                Attach File
                <input
                  hidden
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png"
                  onChange={(e) => {
                    if (e.target.files?.length > 0) {
                      setAttachment(e.target.files[0]);
                    }
                  }}
                />
              </Button>

              {attachment && (
                <Typography
                  variant="body2"
                  color="text.secondary"
                  sx={{ mt: 1 }}
                >
                  {attachment.name}
                </Typography>
              )}
            </Box>
          </>
        )}
      </DialogContent>

      <DialogActions>
        <Button onClick={onClose} disabled={loading}>
          Cancel
        </Button>

        <Button
          variant="contained"
          onClick={onSubmit}
          disabled={
            loading ||
            (isCuti && isLeaveExceeded) ||
            (isBusinessTrip &&
              (!businessTrip?.destination?.trim() ||
                !tripDeparture ||
                !tripReturn ||
                tripReturn < tripDeparture ||
                postTripDateInvalid ||
                postTripExpenseInvalid ||
                (!isPostTrip &&
                  !businessTrip?.hrDeterminesAccommodation &&
                  (!businessTrip?.accommodationName?.trim() ||
                    businessTrip?.hotelRate === "" ||
                    businessTrip?.fnbRate === "" ||
                    !Number.isFinite(Number(businessTrip?.hotelRate)) ||
                    !Number.isFinite(Number(businessTrip?.fnbRate)) ||
                    Number(businessTrip?.hotelRate) < 0 ||
                    Number(businessTrip?.fnbRate) < 0)) ||
                !reason.trim())) ||
            (!isBusinessTrip &&
              (!startDate ||
                !reason.trim() ||
                (isOvertime && (!startTime || !endTime)) ||
                (isPermission &&
                  (!startTime || !endTime || endTime <= startTime)) ||
                (!isOvertime && !isPermission && !endDate)))
          }
        >
          {loading
            ? "Submitting..."
            : isBusinessTrip
              ? "Submit Business Trip"
              : isOvertime
                ? "Submit Overtime Request"
                : "Submit"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
