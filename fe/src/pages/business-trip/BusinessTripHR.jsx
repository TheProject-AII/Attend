import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControl,
  Grid,
  IconButton,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TablePagination,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";

import {
  Refresh,
  FileDownload,
  PictureAsPdf,
  FlightTakeoff,
  PendingActions,
  Visibility,
  EventAvailable,
  PeopleAlt,
  Payments,
  Close,
  AccountBalance,
  History,
  ReceiptLong,
  CloudUpload,
} from "@mui/icons-material";

import api from "../../services/api";

const numberInputSx = {
  "& input[type=number]": {
    MozAppearance: "textfield",
  },
  "& input[type=number]::-webkit-outer-spin-button": {
    WebkitAppearance: "none",
    margin: 0,
  },
  "& input[type=number]::-webkit-inner-spin-button": {
    WebkitAppearance: "none",
    margin: 0,
  },
};

// Simpan nilai sebagai string angka berformat ribuan untuk tampilan,
// lalu parse kembali menjadi angka murni saat dikirim ke backend.
const formatRupiahInput = (value) => {
  const digits = String(value ?? "").replace(/\D/g, "");
  if (!digits) return "";
  return new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 }).format(
    Number(digits),
  );
};

const parseRupiahInput = (value) => {
  const digits = String(value ?? "").replace(/\D/g, "");
  return digits === "" ? NaN : Number(digits);
};

// Pertahankan posisi kursor ketika pemisah ribuan otomatis ditambahkan.
const handleRupiahInputChange = (event, setValue) => {
  const input = event.target;
  const rawValue = input.value;
  const cursorPosition = input.selectionStart ?? rawValue.length;
  const digitsBeforeCursor = rawValue
    .slice(0, cursorPosition)
    .replace(/\D/g, "").length;
  const formattedValue = formatRupiahInput(rawValue);

  setValue(formattedValue);

  requestAnimationFrame(() => {
    let nextCursorPosition = 0;
    let digitCount = 0;

    while (
      nextCursorPosition < formattedValue.length &&
      digitCount < digitsBeforeCursor
    ) {
      if (/\d/.test(formattedValue[nextCursorPosition])) digitCount += 1;
      nextCursorPosition += 1;
    }

    if (input.isConnected)
      input.setSelectionRange(nextCursorPosition, nextCursorPosition);
  });
};

const formatDate = (value) => {
  if (!value) return "-";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";

  return date.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const formatDateTime = (value) => {
  if (!value) return "-";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";

  return date.toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const formatRupiah = (value) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(Number(value || 0));

const STATUS_OPTIONS = [
  "PENDING_MANAGER",
  "PENDING_HR",
  "PENDING_DIRECTOR",
  "PENDING_FINANCE",
  "ON_TRIP",
  "PENDING_SETTLEMENT",
  "COMPLETED",
  "REJECTED",
  "CANCELLED",
];

const getStatusLabel = (status) => {
  const labels = {
    PENDING_MANAGER: "Waiting Manager",
    PENDING_HR: "Waiting HR",
    PENDING_DIRECTOR: "Waiting Director",
    PENDING_FINANCE: "Waiting Finance",
    ON_TRIP: "On Trip",
    PENDING_SETTLEMENT: "Waiting Settlement",
    COMPLETED: "Done",
    REJECTED: "Reject",
    CANCELLED: "Cancel",
  };

  return labels[status] || status || "-";
};

const getStatusColor = (status) => {
  const colors = {
    PENDING_MANAGER: "warning",
    PENDING_HR: "warning",
    PENDING_DIRECTOR: "warning",
    PENDING_FINANCE: "warning",
    ON_TRIP: "info",
    PENDING_SETTLEMENT: "secondary",
    COMPLETED: "success",
    REJECTED: "error",
    CANCELLED: "default",
    APPROVED: "success",
    PENDING: "warning",
  };

  return colors[status] || "default";
};

function SummaryCard({ title, value, subtitle, icon, color }) {
  return (
    <Card
      elevation={0}
      sx={{
        height: "100%",
        minWidth: 0,
        border: "1px solid",
        borderColor: "divider",
        borderRadius: 1,
      }}
    >
      <CardContent sx={{ p: 2.5 }}>
        <Stack
          direction="row"
          justifyContent="space-between"
          alignItems="flex-start"
          spacing={1.5}
          sx={{ minWidth: 0 }}
        >
          <Box sx={{ minWidth: 0 }}>
            <Typography color="text.secondary" fontSize={13}>
              {title}
            </Typography>

            <Typography variant="h4" fontWeight={700} mt={1}>
              {value}
            </Typography>

            <Typography
              color="text.secondary"
              fontSize={12}
              mt={1}
              sx={{ lineHeight: 1.4, overflowWrap: "anywhere" }}
            >
              {subtitle}
            </Typography>
          </Box>

          <Box
            sx={{
              width: 46,
              height: 46,
              borderRadius: 1,
              bgcolor: `${color}.light`,
              color: `${color}.main`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            {icon}
          </Box>
        </Stack>
      </CardContent>
    </Card>
  );
}

function DetailItem({ label, value, bold = false }) {
  return (
    <Box sx={{ minWidth: 0 }}>
      <Typography
        color="text.secondary"
        sx={{
          fontSize: 11,
          fontWeight: 600,
          letterSpacing: 0.25,
          textTransform: "uppercase",
          mb: 0.45,
        }}
      >
        {label}
      </Typography>

      <Typography
        sx={{
          fontSize: 13,
          fontWeight: bold ? 700 : 500,
          color: "text.primary",
          lineHeight: 1.5,
          overflowWrap: "anywhere",
        }}
      >
        {value ?? "-"}
      </Typography>
    </Box>
  );
}

function DetailSection({ title, icon, children, sx = {} }) {
  return (
    <Box sx={{ mb: 2.5, ...sx }}>
      <Stack
        direction="row"
        alignItems="center"
        spacing={1}
        sx={{
          pb: 1,
          mb: 1.75,
          borderBottom: "2px solid",
          borderColor: "text.secondary",
        }}
      >
        <Box sx={{ display: "flex", color: "primary.main" }}>{icon}</Box>
        <Typography sx={{ fontWeight: 800, fontSize: 14, color: "#344454" }}>
          {title}
        </Typography>
      </Stack>
      {children}
    </Box>
  );
}

function BusinessTripDetailDialog({
  open,
  trip,
  onClose,
  onApprove,
  onReject,
  hrAccommodationName,
  setHrAccommodationName,
  hrTransportEstimate,
  setHrTransportEstimate,
  hrHotelRate,
  setHrHotelRate,
  hrFnbRate,
  setHrFnbRate,
  hrTransportProof,
  setHrTransportProof,
  hrHotelProof,
  setHrHotelProof,
  onSaveHRCosts,
  hrCostSaving,
}) {
  if (!trip) return null;

  const approvalHistory = Array.isArray(trip.approval_history)
    ? trip.approval_history
    : [];

  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullWidth
      maxWidth="lg"
      scroll="paper"
      PaperProps={{
        sx: {
          width: "100%",
          maxHeight: "92vh",
          borderRadius: 1,
          overflow: "hidden",
          boxShadow: "0 18px 60px rgba(15, 23, 42, 0.22)",
        },
      }}
    >
      <DialogTitle
        sx={{
          px: { xs: 2, md: 3 },
          py: 2,
          borderBottom: "1px solid",
          borderColor: "divider",
          bgcolor: "#fff",
        }}
      >
        <Stack
          direction="row"
          alignItems="flex-start"
          justifyContent="space-between"
          spacing={2}
        >
          <Box sx={{ minWidth: 0 }}>
            <Typography
              sx={{
                fontSize: { xs: 18, md: 21 },
                fontWeight: 800,
                color: "#245F8F",
              }}
            >
              Detail Business Trip
            </Typography>

            <Stack
              direction="row"
              alignItems="center"
              spacing={1}
              flexWrap="wrap"
              sx={{ mt: 0.5 }}
            >
              <Typography color="text.secondary" fontSize={13}>
                {trip.trip_number || "-"}
              </Typography>
              <Chip
                label={getStatusLabel(trip.status)}
                color={getStatusColor(trip.status)}
                size="small"
                sx={{
                  height: 23,
                  borderRadius: 1,
                  fontWeight: 700,
                  fontSize: 11,
                }}
              />
            </Stack>
          </Box>
        </Stack>
      </DialogTitle>

      <DialogContent
        sx={{
          p: { xs: 2, md: 3 },
          bgcolor: "#F8FAFC",
        }}
      >
        <Box
          sx={{
            width: "100%",
            maxWidth: 1120,
            mx: "auto",
            mt: 1,
            p: { xs: 1.5, md: 2.5 },
            bgcolor: "#fff",
            border: "1px solid #E5E7EB",
            borderRadius: 1,
          }}
        >
          <Grid container spacing={{ xs: 2, md: 3 }}>
            <Grid item xs={12}>
              <DetailSection
                title="Informasi Karyawan"
                icon={<PeopleAlt fontSize="small" />}
              >
                <Grid container spacing={{ xs: 1.5, md: 2.5 }}>
                  <Grid item xs={12} sm={6} md={3}>
                    <DetailItem
                      label="Nama Karyawan"
                      value={trip.employee_name}
                      bold
                    />
                  </Grid>
                  <Grid item xs={12} sm={6} md={3}>
                    <DetailItem label="NIK" value={trip.employee_nik} />
                  </Grid>
                  <Grid item xs={12} sm={6} md={3}>
                    <DetailItem
                      label="Departemen"
                      value={trip.employee_department}
                    />
                  </Grid>
                  <Grid item xs={12} sm={6} md={3}>
                    <DetailItem
                      label="Jabatan"
                      value={trip.employee_position}
                    />
                  </Grid>
                </Grid>
              </DetailSection>
            </Grid>

            <Grid item xs={12}>
              <DetailSection
                title="Informasi Perjalanan"
                icon={<FlightTakeoff fontSize="small" />}
              >
                <Grid container spacing={{ xs: 1.5, md: 2.5 }}>
                  <Grid item xs={12} sm={6} md={3}>
                    <DetailItem
                      label="Nomor Perjalanan"
                      value={trip.trip_number}
                      bold
                    />
                  </Grid>
                  <Grid item xs={12} sm={6} md={3}>
                    <DetailItem label="Nomor SPD" value={trip.letter_number} />
                  </Grid>
                  <Grid item xs={12} sm={6} md={3}>
                    <DetailItem label="Tujuan" value={trip.destination} />
                  </Grid>
                  <Grid item xs={12} sm={6} md={3}>
                    <DetailItem label="Keperluan" value={trip.purpose} />
                  </Grid>
                  <Grid item xs={12} sm={6} md={3}>
                    <DetailItem
                      label="Tanggal Keberangkatan"
                      value={formatDate(trip.departure_date)}
                    />
                  </Grid>
                  <Grid item xs={12} sm={6} md={3}>
                    <DetailItem
                      label="Tanggal Kepulangan"
                      value={formatDate(trip.return_date)}
                    />
                  </Grid>
                  <Grid item xs={12} sm={6} md={3}>
                    <DetailItem
                      label="Durasi"
                      value={`${trip.duration_days || 0} Hari`}
                    />
                  </Grid>
                  <Grid item xs={12} sm={6} md={3}>
                    <DetailItem
                      label="Malam Menginap"
                      value={`${trip.hotel_nights || 0} Malam`}
                    />
                  </Grid>
                  <Grid item xs={12}>
                    <DetailItem
                      label="Catatan Pengajuan"
                      value={trip.notes || "-"}
                    />
                  </Grid>
                </Grid>
              </DetailSection>
            </Grid>
          </Grid>

          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: {
                xs: "minmax(0, 1fr)",
                md: "repeat(2, minmax(0, 1fr))",
              },
              gap: 2,
              alignItems: "start",
              mt: 1,
              "& > *": { minWidth: 0 },
            }}
          >
            <Box sx={{ minWidth: 0 }}>
              <DetailSection
                title="Rincian Estimasi Biaya"
                icon={<ReceiptLong fontSize="small" />}
              >
                <TableContainer
                  component={Paper}
                  variant="outlined"
                  elevation={0}
                  sx={{
                    width: "100%",
                    maxWidth: "100%",
                    borderRadius: 1,
                    overflowX: "hidden",
                  }}
                >
                  <Table
                    size="small"
                    sx={{
                      width: "100%",
                      minWidth: 0,
                      tableLayout: "fixed",
                      "& th, & td": {
                        px: { xs: 1, sm: 1.25 },
                        py: 1.15,
                        fontSize: { xs: 11, sm: 12 },
                      },
                    }}
                  >
                    <colgroup>
                      <col style={{ width: "55%" }} />
                      <col style={{ width: "45%" }} />
                    </colgroup>
                    <TableHead>
                      <TableRow sx={{ bgcolor: "#2D4052" }}>
                        <TableCell sx={{ color: "#fff", fontWeight: 700 }}>
                          Komponen
                        </TableCell>
                        <TableCell
                          align="right"
                          sx={{
                            color: "#fff",
                            fontWeight: 700,
                            whiteSpace: "nowrap",
                          }}
                        >
                          Estimasi
                        </TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {[
                        ["Transportasi", trip.transport_estimate],
                        ["Hotel", trip.hotel_estimate],
                        ["Food & Beverage", trip.fnb_estimate],
                      ].map(([label, value]) => (
                        <TableRow key={label}>
                          <TableCell sx={{ overflowWrap: "anywhere" }}>
                            {label}
                          </TableCell>
                          <TableCell
                            align="right"
                            sx={{ fontWeight: 700, whiteSpace: "nowrap" }}
                          >
                            {formatRupiah(value)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>

                <Paper
                  elevation={0}
                  sx={{
                    mt: 1.25,
                    width: "100%",
                    boxSizing: "border-box",
                    p: 1.5,
                    borderRadius: 1,
                    bgcolor: "#EAF3F8",
                    border: "1px solid #C9DFEC",
                  }}
                >
                  <Typography
                    color="text.secondary"
                    fontSize={11}
                    fontWeight={700}
                  >
                    TOTAL ESTIMASI
                  </Typography>
                  <Typography
                    sx={{
                      fontSize: { xs: 18, sm: 20 },
                      fontWeight: 800,
                      color: "#245F8F",
                      mt: 0.25,
                      overflowWrap: "anywhere",
                    }}
                  >
                    {formatRupiah(trip.total_estimate)}
                  </Typography>
                </Paper>
              </DetailSection>
            </Box>

            {trip.status === "PENDING_HR" && (
              <Box sx={{ minWidth: 0 }}>
                <DetailSection
                  title="Pengaturan Biaya oleh HR"
                  icon={<ReceiptLong fontSize="small" />}
                >
                  <TableContainer
                    component={Paper}
                    variant="outlined"
                    elevation={0}
                    sx={{
                      display: "block",
                      width: "100%",
                      maxWidth: "100%",
                      minWidth: 0,
                      borderRadius: 1,
                      overflowX: "hidden",
                      "& .MuiTable-root": {
                        display: "table",
                        width: "100%",
                        minWidth: "0 !important",
                        maxWidth: "100%",
                        tableLayout: "fixed",
                      },
                    }}
                  >
                    <Table
                      size="small"
                      sx={{
                        display: "table",
                        width: "100% !important",
                        minWidth: "0 !important",
                        maxWidth: "100%",
                        tableLayout: "fixed",
                        boxSizing: "border-box",
                        "& th, & td": {
                          px: 0.75,
                          py: 1.25,
                          fontSize: 11,
                          verticalAlign: "middle",
                          boxSizing: "border-box",
                          overflow: "visible",
                        },
                        "& .MuiTableCell-root:nth-of-type(1)": {
                          width: "24%",
                        },
                        "& .MuiTableCell-root:nth-of-type(2)": {
                          width: "76%",
                        },
                      }}
                    >
                      <colgroup>
                        <col style={{ width: "22%" }} />
                        <col style={{ width: "78%" }} />
                      </colgroup>
                      <TableHead>
                        <TableRow sx={{ bgcolor: "#2D4052" }}>
                          <TableCell sx={{ color: "#fff", fontWeight: 700 }}>
                            Komponen
                          </TableCell>
                          <TableCell sx={{ color: "#fff", fontWeight: 700 }}>
                            Pengaturan
                          </TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        <TableRow>
                          <TableCell sx={{ fontWeight: 600 }}>
                            Transportasi
                          </TableCell>
                          <TableCell>
                            <Stack
                              spacing={0.5}
                              sx={{
                                display: "flex",
                                width: "100%",
                                maxWidth: "100%",
                                minWidth: 0,
                                overflow: "hidden",
                              }}
                            >
                              <Box sx={{ minWidth: 0 }}>
                                <Typography
                                  component="label"
                                  sx={{
                                    display: "block",
                                    mb: 0.5,
                                    px: 0.25,
                                    fontSize: 11,
                                    lineHeight: 1.3,
                                    color: "text.secondary",
                                    fontWeight: 600,
                                  }}
                                >
                                  Estimasi Transportasi (Rp)
                                </Typography>
                                <TextField
                                  size="small"
                                  fullWidth
                                  type="text"
                                  placeholder="Masukkan nominal"
                                  value={hrTransportEstimate}
                                  onChange={(e) =>
                                    handleRupiahInputChange(
                                      e,
                                      setHrTransportEstimate,
                                    )
                                  }
                                  inputProps={{
                                    inputMode: "numeric",
                                    "aria-label":
                                      "Estimasi Transportasi Rupiah",
                                  }}
                                  disabled={hrCostSaving}
                                  sx={{
                                    width: "100%",
                                    minWidth: 0,
                                    "& .MuiInputBase-root": {
                                      minWidth: 0,
                                      height: 40,
                                    },
                                    "& .MuiInputBase-input": {
                                      minWidth: 0,
                                      px: 1.25,
                                    },
                                  }}
                                />
                              </Box>
                              <Button
                                component="label"
                                size="small"
                                variant="outlined"
                                fullWidth
                                startIcon={<CloudUpload fontSize="small" />}
                                disabled={hrCostSaving}
                                sx={{
                                  minWidth: 0,
                                  minHeight: 34,
                                  justifyContent: "flex-start",
                                  overflow: "hidden",
                                  whiteSpace: "nowrap",
                                  textOverflow: "ellipsis",
                                }}
                              >
                                {hrTransportProof
                                  ? hrTransportProof.name
                                  : "Upload Tiket / Bukti Transportasi"}
                                <input
                                  hidden
                                  type="file"
                                  accept=".pdf,.jpg,.jpeg,.png,.webp"
                                  onChange={(e) =>
                                    setHrTransportProof(
                                      e.target.files?.[0] || null,
                                    )
                                  }
                                />
                              </Button>
                            </Stack>
                          </TableCell>
                        </TableRow>
                        <TableRow>
                          <TableCell sx={{ fontWeight: 600 }}>Hotel</TableCell>
                          <TableCell>
                            <Stack
                              spacing={0.5}
                              sx={{
                                display: "flex",
                                width: "100%",
                                maxWidth: "100%",
                                minWidth: 0,
                                overflow: "hidden",
                              }}
                            >
                              <TextField
                                size="small"
                                fullWidth
                                sx={{
                                  width: "100%",
                                  maxWidth: "100%",
                                  minWidth: 0,
                                  "& .MuiInputBase-root": {
                                    width: "100%",
                                    minWidth: 0,
                                  },
                                  "& .MuiInputBase-input": {
                                    minWidth: 0,
                                    px: 1,
                                  },
                                }}
                                label="Nama Penginapan / Hotel"
                                InputLabelProps={{ shrink: true }}
                                value={hrAccommodationName}
                                onChange={(e) =>
                                  setHrAccommodationName(e.target.value)
                                }
                                disabled={hrCostSaving}
                              />
                              <Box sx={{ minWidth: 0 }}>
                                <Typography
                                  component="label"
                                  sx={{
                                    display: "block",
                                    mb: 0.5,
                                    px: 0.25,
                                    fontSize: 11,
                                    lineHeight: 1.3,
                                    color: "text.secondary",
                                    fontWeight: 600,
                                  }}
                                >
                                  Tarif Hotel per Malam (Rp)
                                </Typography>
                                <TextField
                                  size="small"
                                  fullWidth
                                  type="text"
                                  placeholder="Masukkan nominal"
                                  value={hrHotelRate}
                                  onChange={(e) =>
                                    handleRupiahInputChange(e, setHrHotelRate)
                                  }
                                  inputProps={{
                                    inputMode: "numeric",
                                    "aria-label":
                                      "Tarif Hotel per Malam Rupiah",
                                  }}
                                  disabled={hrCostSaving}
                                  sx={{
                                    width: "100%",
                                    minWidth: 0,
                                    "& .MuiInputBase-root": {
                                      minWidth: 0,
                                      height: 40,
                                    },
                                    "& .MuiInputBase-input": {
                                      minWidth: 0,
                                      px: 1.25,
                                    },
                                  }}
                                />
                              </Box>
                              <Button
                                component="label"
                                size="small"
                                variant="outlined"
                                fullWidth
                                startIcon={<CloudUpload fontSize="small" />}
                                disabled={hrCostSaving}
                                sx={{
                                  minWidth: 0,
                                  minHeight: 34,
                                  justifyContent: "flex-start",
                                  overflow: "hidden",
                                  whiteSpace: "nowrap",
                                  textOverflow: "ellipsis",
                                }}
                              >
                                {hrHotelProof
                                  ? hrHotelProof.name
                                  : "Upload Bukti Hotel"}
                                <input
                                  hidden
                                  type="file"
                                  accept=".pdf,.jpg,.jpeg,.png,.webp"
                                  onChange={(e) =>
                                    setHrHotelProof(e.target.files?.[0] || null)
                                  }
                                />
                              </Button>
                            </Stack>
                          </TableCell>
                        </TableRow>
                        <TableRow>
                          <TableCell sx={{ fontWeight: 600 }}>
                            Food & Beverage
                          </TableCell>
                          <TableCell>
                            <Stack spacing={0.5} sx={{ minWidth: 0 }}>
                              <Typography
                                component="label"
                                sx={{
                                  display: "block",
                                  px: 0.25,
                                  fontSize: 11,
                                  lineHeight: 1.3,
                                  color: "text.secondary",
                                  fontWeight: 600,
                                }}
                              >
                                Food & Beverage per Hari (Rp)
                              </Typography>
                              <TextField
                                size="small"
                                fullWidth
                                type="text"
                                placeholder="Masukkan nominal"
                                value={hrFnbRate}
                                onChange={(e) =>
                                  handleRupiahInputChange(e, setHrFnbRate)
                                }
                                inputProps={{
                                  inputMode: "numeric",
                                  "aria-label":
                                    "Food and Beverage per Hari Rupiah",
                                }}
                                disabled={hrCostSaving}
                                sx={{
                                  width: "100%",
                                  minWidth: 0,
                                  "& .MuiInputBase-root": {
                                    minWidth: 0,
                                    height: 40,
                                  },
                                  "& .MuiInputBase-input": {
                                    minWidth: 0,
                                    px: 1.25,
                                  },
                                }}
                                helperText="Tidak memerlukan bukti."
                              />
                            </Stack>
                          </TableCell>
                        </TableRow>
                      </TableBody>
                    </Table>
                  </TableContainer>

                  <Alert
                    severity="info"
                    sx={{
                      mt: 1,
                      borderRadius: 1,
                      py: 0,
                      "& .MuiAlert-message": { py: 0.75 },
                    }}
                  >
                    Hotel: {trip.hotel_nights || 0} malam. F&B:{" "}
                    {trip.duration_days || 0} hari.
                  </Alert>

                  <Button
                    fullWidth
                    variant="contained"
                    onClick={onSaveHRCosts}
                    disabled={hrCostSaving}
                    startIcon={
                      hrCostSaving ? (
                        <CircularProgress size={18} color="inherit" />
                      ) : (
                        <ReceiptLong />
                      )
                    }
                    sx={{ mt: 1.25, height: 40, borderRadius: 1 }}
                  >
                    {hrCostSaving
                      ? "Menyimpan Biaya..."
                      : "Simpan Perubahan Biaya"}
                  </Button>
                </DetailSection>
              </Box>
            )}

            <Box sx={{ minWidth: 0 }}>
              <DetailSection
                title="Informasi Pencairan Finance"
                icon={<Payments fontSize="small" />}
              >
                {trip.disbursement_id ? (
                  <Paper
                    variant="outlined"
                    elevation={0}
                    sx={{ p: 2, borderRadius: 1 }}
                  >
                    <Stack
                      direction="row"
                      justifyContent="space-between"
                      alignItems="center"
                      spacing={1}
                      mb={2}
                    >
                      <Typography fontWeight={700} fontSize={13}>
                        Pencairan Tercatat
                      </Typography>
                      <Chip
                        label={trip.disbursement_status || "PAID"}
                        color="success"
                        size="small"
                      />
                    </Stack>
                    <Grid container spacing={2}>
                      <Grid item xs={12} sm={6}>
                        <DetailItem
                          label="Nominal Pencairan"
                          value={formatRupiah(trip.disbursement_amount)}
                          bold
                        />
                      </Grid>
                      <Grid item xs={12} sm={6}>
                        <DetailItem
                          label="Metode Pembayaran"
                          value={
                            trip.payment_method === "BANK_TRANSFER"
                              ? "Bank Transfer"
                              : trip.payment_method === "CASH"
                                ? "Cash"
                                : trip.payment_method
                          }
                        />
                      </Grid>
                      <Grid item xs={12} sm={6}>
                        <DetailItem
                          label="Nomor Referensi Transfer"
                          value={trip.payment_reference || "-"}
                        />
                      </Grid>
                      <Grid item xs={12} sm={6}>
                        <DetailItem
                          label="Tanggal Pembayaran"
                          value={formatDate(trip.payment_date)}
                        />
                      </Grid>
                      <Grid item xs={12} sm={6}>
                        <DetailItem
                          label="Diproses Oleh"
                          value={trip.processed_by_name || "-"}
                        />
                      </Grid>
                      <Grid item xs={12} sm={6}>
                        <DetailItem
                          label="Waktu Proses"
                          value={formatDateTime(trip.processed_at)}
                        />
                      </Grid>
                      <Grid item xs={12}>
                        <DetailItem
                          label="Catatan Finance"
                          value={trip.payment_notes || "-"}
                        />
                      </Grid>
                    </Grid>
                  </Paper>
                ) : (
                  <Alert severity="info" sx={{ borderRadius: 1 }}>
                    Belum ada pencairan dana yang tercatat oleh Finance.
                  </Alert>
                )}
              </DetailSection>
            </Box>

            <Box sx={{ minWidth: 0 }}>
              <DetailSection
                title="Riwayat Approval"
                icon={<History fontSize="small" />}
              >
                {approvalHistory.length > 0 ? (
                  <Stack spacing={1.25}>
                    {approvalHistory.map((approval) => (
                      <Paper
                        key={approval.id}
                        variant="outlined"
                        elevation={0}
                        sx={{
                          p: 1.5,
                          pr: 11,
                          borderRadius: 1,
                          position: "relative",
                          minHeight: 76,
                        }}
                      >
                        <Chip
                          size="small"
                          label={approval.status}
                          color={getStatusColor(approval.status)}
                          sx={{
                            position: "absolute",
                            top: 12,
                            right: 12,
                            fontWeight: 700,
                            maxWidth: "45%",
                          }}
                        />
                        <Box sx={{ minWidth: 0 }}>
                          <Typography
                            fontWeight={700}
                            fontSize={10}
                            sx={{ overflowWrap: "anywhere" }}
                          >
                            {approval.approval_stage}
                          </Typography>
                          <Typography
                            fontSize={10}
                            color="text.secondary"
                            sx={{ overflowWrap: "anywhere" }}
                          >
                            {approval.approver_name || "-"}
                            {approval.approver_role
                              ? ` • ${approval.approver_role}`
                              : ""}
                          </Typography>
                        </Box>
                        <Typography fontSize={11} color="text.secondary" mt={1}>
                          {formatDateTime(approval.action_at)}
                        </Typography>
                        {approval.comments && (
                          <Typography fontSize={10} mt={0.75}>
                            Catatan: {approval.comments}
                          </Typography>
                        )}
                      </Paper>
                    ))}
                  </Stack>
                ) : (
                  <Typography color="text.secondary" fontSize={13}>
                    Belum ada riwayat approval.
                  </Typography>
                )}
              </DetailSection>
            </Box>
          </Box>
          {trip.rejection_reason && (
            <Alert severity="error" sx={{ borderRadius: 1, mt: 2.5 }}>
              Alasan penolakan: {trip.rejection_reason}
            </Alert>
          )}
        </Box>
      </DialogContent>

      <Divider />
      <DialogActions
        sx={{
          px: { xs: 2, md: 3 },
          py: 1.5,
          bgcolor: "#fff",
          justifyContent: "space-between",
          position: "sticky",
          bottom: 0,
          zIndex: 1,
        }}
      >
        <Box>
          {trip.status === "PENDING_HR" && (
            <Stack direction="row" spacing={1}>
              <Button variant="outlined" color="error" onClick={onReject}>
                Reject
              </Button>
              <Button variant="contained" color="success" onClick={onApprove}>
                Approve
              </Button>
            </Stack>
          )}
        </Box>
        <Button
          variant="outlined"
          onClick={onClose}
          sx={{ borderRadius: 1, px: 2.5 }}
        >
          Tutup
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export default function BusinessTripHR() {
  const [summary, setSummary] = useState({});
  const [trips, setTrips] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [searchTerm, setSearchTerm] = useState("");
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);

  const [detailOpen, setDetailOpen] = useState(false);
  const [selectedTrip, setSelectedTrip] = useState(null);

  const [approvalDialogOpen, setApprovalDialogOpen] = useState(false);
  const [approvalAction, setApprovalAction] = useState("");
  const [approvalComments, setApprovalComments] = useState("");
  const [hrAccommodationName, setHrAccommodationName] = useState("");
  const [hrHotelRate, setHrHotelRate] = useState("");
  const [hrFnbRate, setHrFnbRate] = useState("");
  const [hrTransportEstimate, setHrTransportEstimate] = useState("");
  const [hrTransportProof, setHrTransportProof] = useState(null);
  const [hrHotelProof, setHrHotelProof] = useState(null);
  const [hrCostSaving, setHrCostSaving] = useState(false);
  const [approvalLoading, setApprovalLoading] = useState(false);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [summaryResult, tripsResult] = await Promise.allSettled([
        api.get("/business-trips/dashboard/summary"),
        api.get("/business-trips/hr/all"),
      ]);

      if (summaryResult.status === "fulfilled") {
        setSummary(summaryResult.value.data?.data || {});
      } else {
        console.error(
          "HR BUSINESS TRIP SUMMARY ERROR:",
          summaryResult.reason?.response?.data || summaryResult.reason,
        );
      }

      if (tripsResult.status === "fulfilled") {
        setTrips(tripsResult.value.data?.data || []);
      } else {
        console.error(
          "HR BUSINESS TRIP HISTORY ERROR:",
          tripsResult.reason?.response?.data || tripsResult.reason,
        );

        setTrips([]);
        setError(
          tripsResult.reason?.response?.data?.message ||
            "Gagal mengambil seluruh data Business Trip HR.",
        );
      }
    } catch (error) {
      console.error("HR BUSINESS TRIP ERROR:", error);
      setError("Gagal mengambil data Business Trip HR.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const filteredTrips = useMemo(() => {
    const keyword = searchTerm.trim().toLowerCase();

    return trips.filter((trip) => {
      const matchesStatus =
        statusFilter === "ALL" || trip.status === statusFilter;

      const searchableText = [
        trip.trip_number,
        trip.employee_name,
        trip.employee_position,
        trip.employee_department,
        trip.destination,
        trip.purpose,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return matchesStatus && (!keyword || searchableText.includes(keyword));
    });
  }, [trips, statusFilter, searchTerm]);

  const paginatedTrips = useMemo(() => {
    const startIndex = page * rowsPerPage;
    return filteredTrips.slice(startIndex, startIndex + rowsPerPage);
  }, [filteredTrips, page, rowsPerPage]);

  useEffect(() => {
    setPage(0);
  }, [statusFilter, searchTerm, rowsPerPage]);

  const pendingCount = trips.filter((trip) =>
    [
      "PENDING_MANAGER",
      "PENDING_HR",
      "PENDING_DIRECTOR",
      "PENDING_FINANCE",
    ].includes(trip.status),
  ).length;

  const paidCount = trips.filter((trip) => trip.disbursement_id).length;

  const summaryCards = [
    {
      title: "Total Business Trip",
      value: trips.length,
      subtitle: "Seluruh pengajuan perjalanan dinas",
      icon: <FlightTakeoff />,
      color: "primary",
    },
    {
      title: "Menunggu Approval",
      value: pendingCount,
      subtitle: "Menunggu proses persetujuan",
      icon: <PendingActions />,
      color: "warning",
    },
    {
      title: "Sudah Dicairkan",
      value: paidCount,
      subtitle: "Memiliki catatan pencairan Finance",
      icon: <Payments />,
      color: "success",
    },
    {
      title: "Sedang Berjalan",
      value: trips.filter((trip) => trip.status === "ON_TRIP").length,
      subtitle: "Perjalanan sedang berlangsung",
      icon: <PeopleAlt />,
      color: "info",
    },
  ];

  const handleOpenDetail = (trip) => {
    setSelectedTrip(trip);

    setHrAccommodationName(trip.accommodation_name || "");
    setHrTransportEstimate(
      formatRupiahInput(Number(trip.transport_estimate ?? 0)),
    );
    setHrHotelRate(formatRupiahInput(Number(trip.hotel_rate ?? 0)));
    setHrFnbRate(formatRupiahInput(Number(trip.fnb_rate ?? 0)));

    setHrTransportProof(null);
    setHrHotelProof(null);

    setDetailOpen(true);
  };

  // SPD dapat dicetak setelah approval Director selesai.
  const isDirectorApproved = (trip) =>
    ["PENDING_FINANCE", "ON_TRIP", "PENDING_SETTLEMENT", "COMPLETED"].includes(
      trip?.status,
    );

  const handleDownloadSPD = async (trip) => {
    if (!trip?.id) return;

    try {
      const response = await api.get(`/business-trips/${trip.id}/letter/pdf`, {
        responseType: "blob",
      });

      const blob = new Blob([response.data], {
        type: response.headers?.["content-type"] || "application/pdf",
      });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `SPD-${trip.trip_number || trip.id}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error("DOWNLOAD SPD ERROR:", err?.response?.data || err);
      window.alert(
        "Gagal mengunduh SPD. Pastikan endpoint PDF SPD sudah tersedia di backend.",
      );
    }
  };

  const handleCloseDetail = () => {
    setDetailOpen(false);
    setSelectedTrip(null);
  };
  const handleSaveHRCosts = async () => {
    if (!selectedTrip?.id) return;

    const numericValues = [
      parseRupiahInput(hrTransportEstimate),
      parseRupiahInput(hrHotelRate),
      parseRupiahInput(hrFnbRate),
    ];

    if (numericValues.some((value) => !Number.isFinite(value) || value < 0)) {
      window.alert("Semua nominal biaya harus berupa angka nol atau lebih.");
      return;
    }

    if (parseRupiahInput(hrHotelRate) > 0 && !hrAccommodationName.trim()) {
      window.alert("Nama penginapan wajib diisi jika tarif hotel diisi.");
      return;
    }

    const formData = new FormData();

    formData.append(
      "transport_estimate",
      String(parseRupiahInput(hrTransportEstimate)),
    );
    formData.append("hotel_rate", String(parseRupiahInput(hrHotelRate)));
    formData.append("fnb_rate", String(parseRupiahInput(hrFnbRate)));
    formData.append("accommodation_name", hrAccommodationName.trim());

    if (hrTransportProof) {
      formData.append("transport_proof", hrTransportProof);
    }

    if (hrHotelProof) {
      formData.append("hotel_proof", hrHotelProof);
    }

    setHrCostSaving(true);

    try {
      await api.put(
        `/business-trips/approvals/${selectedTrip.id}/hr-costs`,
        formData,
      );

      // Refresh daftar dan ambil data terbaru untuk detail yang sedang terbuka.
      await fetchData();

      const refreshed = await api.get("/business-trips/hr/all");
      const updatedTrip = (refreshed.data?.data || []).find(
        (item) => item.id === selectedTrip.id,
      );

      if (updatedTrip) {
        setSelectedTrip(updatedTrip);
        setHrAccommodationName(updatedTrip.accommodation_name || "");
        setHrTransportEstimate(
          formatRupiahInput(Number(updatedTrip.transport_estimate ?? 0)),
        );
        setHrHotelRate(formatRupiahInput(Number(updatedTrip.hotel_rate ?? 0)));
        setHrFnbRate(formatRupiahInput(Number(updatedTrip.fnb_rate ?? 0)));
      }

      setHrTransportProof(null);
      setHrHotelProof(null);

      window.alert("Perubahan biaya Business Trip berhasil disimpan.");
    } catch (err) {
      console.error(
        "SAVE HR BUSINESS TRIP COST ERROR:",
        err?.response?.data || err,
      );

      window.alert(
        err?.response?.data?.message ||
          "Gagal menyimpan perubahan biaya Business Trip.",
      );
    } finally {
      setHrCostSaving(false);
    }
  };
  const openApprovalDialog = (action) => {
    setApprovalAction(action);
    setApprovalComments("");
    setHrAccommodationName(selectedTrip?.accommodation_name || "");
    setHrHotelRate(formatRupiahInput(Number(selectedTrip?.hotel_rate ?? 0)));
    setHrFnbRate(formatRupiahInput(Number(selectedTrip?.fnb_rate ?? 0)));
    setApprovalDialogOpen(true);
  };

  const handleSubmitHRApproval = async () => {
    if (!selectedTrip?.id || !approvalAction) return;

    if (approvalAction === "REJECT" && !approvalComments.trim()) {
      window.alert("Alasan penolakan wajib diisi.");
      return;
    }

    setApprovalLoading(true);

    try {
      await api.post(`/business-trips/approvals/${selectedTrip.id}/hr-action`, {
        action: approvalAction,
        comments: approvalComments.trim(),
        accommodation_name: hrAccommodationName.trim(),
        hotel_rate: parseRupiahInput(hrHotelRate),
        fnb_rate: parseRupiahInput(hrFnbRate),
      });

      window.alert(
        approvalAction === "APPROVE"
          ? "Business Trip berhasil disetujui."
          : "Business Trip berhasil ditolak.",
      );

      setApprovalDialogOpen(false);
      setDetailOpen(false);
      setSelectedTrip(null);
      setApprovalAction("");
      setApprovalComments("");
      await fetchData();
    } catch (err) {
      console.error(
        "HR BUSINESS TRIP APPROVAL ERROR:",
        err?.response?.data || err,
      );
      window.alert(
        err?.response?.data?.message ||
          "Gagal memproses approval Business Trip.",
      );
    } finally {
      setApprovalLoading(false);
    }
  };

  const exportRows = filteredTrips.map((trip) => ({
    "Trip Number": trip.trip_number || "-",
    Employee: trip.employee_name || "-",
    Roles: trip.employee_position || "-",
    Department: trip.employee_department || "-",
    Destination: trip.destination || "-",
    Purpose: trip.purpose || "-",
    Departure: formatDate(trip.departure_date),
    Return: formatDate(trip.return_date),
    Estimate: Number(trip.total_estimate || 0),
    Disbursement: trip.disbursement_id
      ? Number(trip.disbursement_amount || 0)
      : 0,
    Status: getStatusLabel(trip.status),
    Payment: trip.disbursement_id
      ? trip.payment_method === "BANK_TRANSFER"
        ? "Transfer"
        : trip.payment_method === "CASH"
          ? "Cash"
          : trip.disbursement_status || "Tercatat"
      : "Unpaid",
    "Payment Date": formatDate(trip.payment_date),
    "Payment Reference": trip.payment_reference || "-",
  }));

  const totalEstimate = exportRows.reduce(
    (total, row) => total + Number(row.Estimate || 0),
    0,
  );

  const buildExportTotalRow = (headers) => {
    const estimateIndex = headers.indexOf("Estimate");
    const remainingColumns = headers.length - estimateIndex - 1;
    return `<tr class="total-row"><td colspan="${estimateIndex}">TOTAL ESTIMASI</td><td>${escapeHtml(formatRupiah(totalEstimate))}</td>${remainingColumns > 0 ? `<td colspan="${remainingColumns}"></td>` : ""}</tr>`;
  };

  const escapeHtml = (value) =>
    String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");

  const getExportFileName = (extension) => {
    const date = new Date().toISOString().slice(0, 10);
    const status =
      statusFilter === "ALL" ? "semua-status" : statusFilter.toLowerCase();
    return `business-trip-${status}-${date}.${extension}`;
  };

  const handleExportExcel = () => {
    if (!exportRows.length) {
      window.alert("Tidak ada data Business Trip untuk diexport.");
      return;
    }

    const headers = Object.keys(exportRows[0]);
    const tableRows = exportRows
      .map(
        (row) =>
          `<tr>${headers
            .map((header) => {
              const value = row[header];
              const isCurrencyColumn = ["Estimate", "Disbursement"].includes(
                header,
              );
              const displayValue = isCurrencyColumn
                ? escapeHtml(formatRupiah(Number(value || 0)))
                : escapeHtml(value);
              return `<td>${displayValue}</td>`;
            })
            .join("")}</tr>`,
      )
      .join("");

    const excelHtml = `
      <html xmlns:o="urn:schemas-microsoft-com:office:office"
            xmlns:x="urn:schemas-microsoft-com:office:excel"
            xmlns="http://www.w3.org/TR/REC-html40">
        <head>
          <meta charset="UTF-8" />
          <style>
            table { border-collapse: collapse; width: 100%; }
            th, td { border: 1px solid #999; padding: 6px; }
            th { background: #e8f0ee; font-weight: bold; }
            td { mso-number-format: "\\@"; }
          </style>
        </head>
        <body>
          <h2>Laporan Business Trip</h2>
          <p>Filter status: ${escapeHtml(
            statusFilter === "ALL"
              ? "Semua Status"
              : getStatusLabel(statusFilter),
          )}</p>
          <p>Total data: ${exportRows.length}</p>
          <table>
            <thead><tr>${headers
              .map((header) => `<th>${escapeHtml(header)}</th>`)
              .join("")}</tr></thead>
            <tbody>${tableRows}</tbody>
            <tfoot>${buildExportTotalRow(headers)}</tfoot>
          </table>
        </body>
      </html>`;

    const blob = new Blob(["\ufeff", excelHtml], {
      type: "application/vnd.ms-excel;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = getExportFileName("xls");
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handleExportPDF = () => {
    if (!exportRows.length) {
      window.alert("Tidak ada data Business Trip untuk diexport.");
      return;
    }

    const headers = Object.keys(exportRows[0]);
    const tableRows = exportRows
      .map(
        (row) =>
          `<tr>${headers
            .map((header) => {
              const value = row[header];
              const isCurrencyColumn = ["Estimate", "Disbursement"].includes(
                header,
              );
              const displayValue = isCurrencyColumn
                ? escapeHtml(formatRupiah(Number(value || 0)))
                : escapeHtml(value);
              return `<td>${displayValue}</td>`;
            })
            .join("")}</tr>`,
      )
      .join("");

    const printWindow = window.open("", "_blank");
    if (!printWindow) {
      window.alert(
        "Popup diblokir browser. Izinkan popup untuk halaman HRIS, lalu coba export PDF lagi.",
      );
      return;
    }

    printWindow.document.open();
    printWindow.document.write(`
      <!DOCTYPE html>
      <html lang="id">
        <head>
          <meta charset="UTF-8" />
          <title>Laporan Business Trip</title>
          <style>
            @page { size: landscape; margin: 12mm; }
            body { font-family: Arial, sans-serif; color: #222; }
            h2 { margin: 0 0 6px; }
            p { margin: 4px 0; font-size: 11px; }
            table { border-collapse: collapse; width: 100%; margin-top: 16px; }
            th, td { border: 1px solid #bbb; padding: 6px; font-size: 8px; text-align: left; }
            th { background: #e8f0ee; }
            tr { page-break-inside: avoid; }
            .total-row td { font-weight: bold; background: #f1f5f3; }
            .document-footer {
              margin-top: 35px;
              padding-top: 8px;
              text-align: center;
              color: #666;
              font-size: 9px;
            }
            .signature-section {
              display: flex;
              justify-content: space-between;
              gap: 28px;
              margin-top: 42px;
              page-break-inside: avoid;
              break-inside: avoid;
            }
            .signature-box {
              flex: 1;
              min-width: 0;
              text-align: center;
              font-size: 10px;
            }
            .signature-title { min-height: 16px; margin-bottom: 2px; }
            .signature-space { height: 72px; }
            .signature-line {
              width: 85%;
              margin: 0 auto 4px;
              border-bottom: 1px solid #222;
            }
            .signature-role { font-weight: bold; }
            @media print { body { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }
          </style>
        </head>
        <body>
          <h2>Business Trip Report</h2>
          <p>Filter status: ${escapeHtml(
            statusFilter === "ALL" ? "All" : getStatusLabel(statusFilter),
          )}</p>
          <p>Printed: ${escapeHtml(new Date().toLocaleString("id-ID"))}</p>
          <table>
            <thead><tr>${headers
              .map((header) => `<th>${escapeHtml(header)}</th>`)
              .join("")}</tr></thead>
            <tbody>${tableRows}</tbody>
            <tfoot>${buildExportTotalRow(headers)}</tfoot>
          </table>
          <section class="signature-section">
            <div class="signature-box">
              <div class="signature-title">Dibuat oleh,</div>
              <div class="signature-space"></div>
              <div class="signature-line"></div>
              <div class="signature-role">HR</div>
            </div>
            <div class="signature-box">
              <div class="signature-title">Diperiksa oleh,</div>
              <div class="signature-space"></div>
              <div class="signature-line"></div>
              <div class="signature-role">Finance</div>
            </div>
            <div class="signature-box">
              <div class="signature-title">Disetujui oleh,</div>
              <div class="signature-space"></div>
              <div class="signature-line"></div>
              <div class="signature-role">Director</div>
            </div>
          </section>
          <footer class="document-footer">
            Dicetak melalui Sistem PRIDE • Dokumen untuk keperluan administrasi internal
          </footer>
          <script>
            window.onload = function () {
              window.focus();
              window.print();
            };
          </script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  return (
    <Box sx={{ p: { xs: 2, md: 3 } }}>
      <Stack
        direction={{ xs: "column", sm: "row" }}
        justifyContent="space-between"
        alignItems={{ xs: "flex-start", sm: "center" }}
        spacing={2}
        mb={3}
      ></Stack>

      {error && (
        <Alert severity="error" sx={{ mb: 3, borderRadius: 1 }}>
          {error}
        </Alert>
      )}

      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: {
            xs: "1fr",
            sm: "repeat(2, minmax(0, 1fr))",
            lg: "repeat(4, minmax(0, 1fr))",
          },
          gap: 2,
          mb: 3,
          width: "100%",
          alignItems: "stretch",
        }}
      >
        {summaryCards.map((item) => (
          <Box key={item.title} sx={{ minWidth: 0 }}>
            <SummaryCard {...item} />
          </Box>
        ))}
      </Box>

      <Card
        elevation={0}
        sx={{
          border: "1px solid",
          borderColor: "divider",
          borderRadius: 1,
          minWidth: 0,
        }}
      >
        <CardContent sx={{ p: { xs: 2, md: 2.5 } }}>
          <Stack
            direction={{ xs: "column", lg: "row" }}
            justifyContent="space-between"
            alignItems={{ xs: "stretch", lg: "center" }}
            spacing={2}
            mb={2.5}
          >
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="h6" fontWeight={700}>
                Seluruh Data Business Trip
              </Typography>

              <Typography color="text.secondary" fontSize={13}>
                Menampilkan seluruh status pengajuan perjalanan dinas.
              </Typography>
            </Box>

            <Stack
              direction="row"
              spacing={1}
              alignItems="center"
              justifyContent={{ xs: "flex-start", lg: "flex-end" }}
              flexWrap="wrap"
              useFlexGap
              sx={{
                flex: "1 1 auto",
                minWidth: 0,
                "& .MuiButton-root": {
                  height: 40,
                  minWidth: 124,
                  px: 1.5,
                  whiteSpace: "nowrap",
                },
                "& .MuiFormControl-root": {
                  width: { xs: "100%", sm: 190 },
                  minWidth: { xs: "100%", sm: 190 },
                },
                "& .MuiInputBase-root": {
                  height: 40,
                },
                "& .MuiChip-root": {
                  height: 32,
                  flexShrink: 0,
                },
              }}
            >
              <Button
                variant="outlined"
                color="success"
                size="small"
                startIcon={<FileDownload />}
                onClick={handleExportExcel}
                disabled={loading || filteredTrips.length === 0}
              >
                Export Excel
              </Button>

              <Button
                variant="outlined"
                color="error"
                size="small"
                startIcon={<PictureAsPdf />}
                onClick={handleExportPDF}
                disabled={loading || filteredTrips.length === 0}
              >
                Export PDF
              </Button>

              <TextField
                size="small"
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
                placeholder="Cari nomor, karyawan, tujuan..."
                aria-label="Cari Business Trip"
                sx={{
                  width: { xs: "100%", sm: 260 },
                  minWidth: { xs: "100%", sm: 260 },
                }}
              />

              <FormControl size="small">
                <InputLabel>Filter Status</InputLabel>
                <Select
                  value={statusFilter}
                  label="Filter Status"
                  onChange={(event) => setStatusFilter(event.target.value)}
                >
                  <MenuItem value="ALL">Semua Status</MenuItem>
                  {STATUS_OPTIONS.map((status) => (
                    <MenuItem key={status} value={status}>
                      {getStatusLabel(status)}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>

              <Button
                variant="outlined"
                color="primary"
                startIcon={<Refresh />}
                onClick={fetchData}
                disabled={loading}
              >
                Refresh
              </Button>
            </Stack>
          </Stack>

          <TableContainer component={Paper} elevation={0}>
            <Table size="medium">
              <TableHead>
                <TableRow sx={{ bgcolor: "action.hover" }}>
                  <TableCell>Trip Number</TableCell>
                  <TableCell>Employee Name</TableCell>
                  <TableCell>Department</TableCell>
                  <TableCell>Destination</TableCell>
                  <TableCell>Departure</TableCell>
                  <TableCell>Return</TableCell>
                  <TableCell align="right">Estimate</TableCell>
                  <TableCell align="right">Disbursement</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell>Payment</TableCell>
                  <TableCell align="center">Action</TableCell>
                </TableRow>
              </TableHead>

              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={11} align="center" sx={{ py: 5 }}>
                      <CircularProgress size={28} />
                      <Typography color="text.secondary" mt={1} fontSize={13}>
                        Memuat seluruh data Business Trip...
                      </Typography>
                    </TableCell>
                  </TableRow>
                ) : filteredTrips.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={11}>
                      <Box textAlign="center" py={5}>
                        <EventAvailable
                          sx={{
                            fontSize: 42,
                            color: "text.disabled",
                            mb: 1,
                          }}
                        />

                        <Typography fontWeight={600}>
                          Tidak ada data Business Trip
                        </Typography>

                        <Typography
                          color="text.secondary"
                          fontSize={13}
                          mt={0.5}
                        >
                          Data dengan filter status ini belum tersedia.
                        </Typography>
                      </Box>
                    </TableCell>
                  </TableRow>
                ) : (
                  paginatedTrips.map((trip) => (
                    <TableRow hover key={trip.id}>
                      <TableCell>
                        <Typography fontWeight={600} fontSize={13}>
                          {trip.trip_number || "-"}
                        </Typography>
                      </TableCell>

                      <TableCell>
                        <Typography fontWeight={600} fontSize={13}>
                          {trip.employee_name || "-"}
                        </Typography>

                        <Typography color="text.secondary" fontSize={12}>
                          {trip.employee_position || "-"}
                        </Typography>
                      </TableCell>

                      <TableCell>{trip.employee_department || "-"}</TableCell>

                      <TableCell>{trip.destination || "-"}</TableCell>

                      <TableCell>{formatDate(trip.departure_date)}</TableCell>

                      <TableCell>{formatDate(trip.return_date)}</TableCell>

                      <TableCell align="right">
                        {formatRupiah(trip.total_estimate)}
                      </TableCell>

                      <TableCell align="right">
                        {trip.disbursement_id
                          ? formatRupiah(trip.disbursement_amount)
                          : "-"}
                      </TableCell>

                      <TableCell>
                        {isDirectorApproved(trip) ? (
                          <Button
                            size="small"
                            variant="contained"
                            color="primary"
                            startIcon={<PictureAsPdf />}
                            onClick={() => handleDownloadSPD(trip)}
                            sx={{
                              borderRadius: 1,
                              fontSize: 11,
                              fontWeight: 700,
                              whiteSpace: "nowrap",
                              textTransform: "none",
                              boxShadow: "none",
                            }}
                          >
                            Cetak SPD
                          </Button>
                        ) : (
                          <Chip
                            label={getStatusLabel(trip.status)}
                            color={getStatusColor(trip.status)}
                            size="small"
                          />
                        )}
                      </TableCell>

                      <TableCell>
                        {trip.disbursement_id ? (
                          <Tooltip
                            title={
                              trip.payment_reference
                                ? `Referensi: ${trip.payment_reference}`
                                : "Tidak ada nomor referensi"
                            }
                          >
                            <Chip
                              label={
                                trip.payment_method === "BANK_TRANSFER"
                                  ? "Transfer"
                                  : trip.payment_method === "CASH"
                                    ? "Cash"
                                    : trip.disbursement_status || "Tercatat"
                              }
                              color="success"
                              size="small"
                              variant="outlined"
                            />
                          </Tooltip>
                        ) : (
                          <Chip
                            label="Belum Dicairkan"
                            size="small"
                            variant="outlined"
                          />
                        )}
                      </TableCell>

                      <TableCell align="center">
                        <Tooltip title="Lihat Detail">
                          <IconButton
                            size="small"
                            color="primary"
                            onClick={() => handleOpenDetail(trip)}
                          >
                            <Visibility fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </TableContainer>

          <TablePagination
            component="div"
            count={filteredTrips.length}
            page={page}
            onPageChange={(_, newPage) => setPage(newPage)}
            rowsPerPage={rowsPerPage}
            onRowsPerPageChange={(event) => {
              setRowsPerPage(Number(event.target.value));
              setPage(0);
            }}
            rowsPerPageOptions={[10, 25, 50, 100]}
            labelRowsPerPage="Baris per halaman:"
            labelDisplayedRows={({ from, to, count }) =>
              `${from}-${to} dari ${count !== -1 ? count : `lebih dari ${to}`}`
            }
            sx={{
              borderTop: 1,
              borderColor: "divider",
              ".MuiTablePagination-toolbar": {
                minHeight: 56,
                px: { xs: 0, sm: 2 },
              },
            }}
          />
        </CardContent>
      </Card>

      <BusinessTripDetailDialog
        open={detailOpen}
        trip={selectedTrip}
        onClose={handleCloseDetail}
        onApprove={() => openApprovalDialog("APPROVE")}
        onReject={() => openApprovalDialog("REJECT")}
        hrAccommodationName={hrAccommodationName}
        setHrAccommodationName={setHrAccommodationName}
        hrTransportEstimate={hrTransportEstimate}
        setHrTransportEstimate={setHrTransportEstimate}
        hrHotelRate={hrHotelRate}
        setHrHotelRate={setHrHotelRate}
        hrFnbRate={hrFnbRate}
        setHrFnbRate={setHrFnbRate}
        hrTransportProof={hrTransportProof}
        setHrTransportProof={setHrTransportProof}
        hrHotelProof={hrHotelProof}
        setHrHotelProof={setHrHotelProof}
        onSaveHRCosts={handleSaveHRCosts}
        hrCostSaving={hrCostSaving}
      />

      <Dialog
        open={approvalDialogOpen}
        onClose={() => {
          if (!approvalLoading) setApprovalDialogOpen(false);
        }}
        fullWidth
        maxWidth="sm"
        PaperProps={{ sx: { borderRadius: 1 } }}
      >
        <DialogTitle>
          {approvalAction === "APPROVE"
            ? "Konfirmasi Approval HR"
            : "Konfirmasi Penolakan HR"}
        </DialogTitle>
        <DialogContent>
          <Typography color="text.secondary" fontSize={14} mb={2}>
            {approvalAction === "APPROVE"
              ? `Setujui pengajuan ${selectedTrip?.trip_number || "Business Trip"}?`
              : `Tolak pengajuan ${selectedTrip?.trip_number || "Business Trip"}?`}
          </Typography>
          {approvalAction === "APPROVE" && (
            <Alert severity="info" sx={{ mb: 2 }}>
              HR dapat menetapkan atau mengubah data penginapan dan uang makan
              sebelum pengajuan diteruskan ke Director.
            </Alert>
          )}
          <TextField
            fullWidth
            multiline
            minRows={3}
            label={
              approvalAction === "REJECT"
                ? "Alasan penolakan (wajib)"
                : "Catatan (opsional)"
            }
            value={approvalComments}
            onChange={(event) => setApprovalComments(event.target.value)}
            required={approvalAction === "REJECT"}
            placeholder={
              approvalAction === "REJECT"
                ? "Masukkan alasan penolakan..."
                : "Tambahkan catatan jika diperlukan..."
            }
            disabled={approvalLoading}
          />
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button
            onClick={() => setApprovalDialogOpen(false)}
            disabled={approvalLoading}
          >
            Batal
          </Button>
          <Button
            variant="contained"
            color={approvalAction === "REJECT" ? "error" : "success"}
            onClick={handleSubmitHRApproval}
            disabled={
              approvalLoading ||
              (approvalAction === "REJECT" && !approvalComments.trim())
            }
            startIcon={
              approvalLoading ? (
                <CircularProgress size={16} color="inherit" />
              ) : null
            }
          >
            {approvalLoading
              ? "Memproses..."
              : approvalAction === "APPROVE"
                ? "Ya, Approve"
                : "Ya, Reject"}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
