import { useEffect, useMemo, useState } from "react";
import {
  Avatar,
  Box,
  Card,
  Chip,
  InputAdornment,
  Skeleton,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import SearchIcon from "@mui/icons-material/Search";
import api from "../../services/api";

const STATUS = {
  PRESENT: { label: "Present", bg: "#00BF63", color: "#0B2E1C" },
  ON_TRIP: { label: "On Trip", bg: "#FFDE59", color: "#3D3200" },
  ON_LEAVE: { label: "On Leave", bg: "#FF914D", color: "#3D1C00" },
};

const FILTERS = [
  { key: "ALL", label: "All" },
  { key: "PRESENT", label: "Present" },
  { key: "ON_TRIP", label: "On Trip" },
  { key: "ON_LEAVE", label: "On Leave" },
];

const formatUntil = (value) => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("id-ID", { day: "numeric", month: "short" });
};

const initials = (name = "") =>
  name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0].toUpperCase())
    .join("");

export default function Directory() {
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("ALL");

  useEffect(() => {
    // Tunggu sebentar setelah mengetik sebelum memanggil API
    const timer = setTimeout(async () => {
      try {
        setLoading(true);
        const response = await api.get("/directory", {
          params: { search: search.trim() || undefined },
        });
        setEmployees(response.data?.data || []);
      } catch (error) {
        console.error("LOAD DIRECTORY ERROR:", error);
        setEmployees([]);
      } finally {
        setLoading(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [search]);

  const counts = useMemo(() => {
    const result = {
      ALL: employees.length,
      PRESENT: 0,
      ON_TRIP: 0,
      ON_LEAVE: 0,
    };
    employees.forEach((item) => {
      if (result[item.today_status] !== undefined)
        result[item.today_status] += 1;
    });
    return result;
  }, [employees]);

  const visible = useMemo(
    () =>
      filter === "ALL"
        ? employees
        : employees.filter((item) => item.today_status === filter),
    [employees, filter],
  );

  return (
    <Box sx={{ bgcolor: "#F5F7FB", minHeight: "100vh", px: 2, pb: 12 }}>
      {/* HEADER STICKY: judul, pencarian, filter */}
      <Box
        sx={{
          position: "sticky",
          top: 0,
          zIndex: 10,
          bgcolor: "#F5F7FB",
          mx: -2,
          px: 2,
          pt: 2,
          pb: 0.5,
          borderBottom: "1px solid #E5E7EB",
          mb: 1.5,
        }}
      >
        <Typography variant="h6" fontWeight={800} mb={1.5}>
          Employee Directory
        </Typography>

        <TextField
          fullWidth
          size="small"
          placeholder="Cari nama, jabatan, atau departemen"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <SearchIcon fontSize="small" />
              </InputAdornment>
            ),
          }}
          sx={{ bgcolor: "#fff", borderRadius: 1, mb: 1.5 }}
        />

        <Stack
          direction="row"
          spacing={1}
          sx={{
            overflowX: "auto",
            pb: 1.5,
            "&::-webkit-scrollbar": { display: "none" },
          }}
        >
          {FILTERS.map((item) => (
            <Chip
              key={item.key}
              label={`${item.label} (${counts[item.key]})`}
              clickable
              color={filter === item.key ? "primary" : "default"}
              onClick={() => setFilter(item.key)}
              sx={{ flexShrink: 0 }}
            />
          ))}
        </Stack>
      </Box>

      {/* DAFTAR KARYAWAN: bagian yang bergulir */}
      <Stack spacing={1.25}>
        {loading ? (
          [...Array(5)].map((_, index) => (
            <Skeleton
              key={index}
              variant="rounded"
              height={76}
              sx={{ borderRadius: 1 }}
            />
          ))
        ) : visible.length === 0 ? (
          <Typography align="center" color="text.secondary" py={4}>
            Tidak ada karyawan yang sesuai.
          </Typography>
        ) : (
          visible.map((item) => {
            const status = STATUS[item.today_status];
            const until = formatUntil(item.until_date);

            return (
              <Card
                key={item.id}
                elevation={0}
                sx={{
                  borderRadius: 1,
                  bgcolor: "#E8ECF2",
                  px: 1.5,
                  py: 1.25,
                  display: "flex",
                  alignItems: "center",
                  gap: 1.5,
                }}
              >
                <Avatar
                  variant="rounded"
                  src={item.photo_url || undefined}
                  alt={item.name}
                  sx={{
                    width: 48,
                    height: 48,
                    borderRadius: 2,
                    bgcolor: "#0D439A",
                    fontWeight: 700,
                    fontSize: 16,
                  }}
                >
                  {initials(item.name)}
                </Avatar>

                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography sx={{ fontWeight: 700, fontSize: 14 }} noWrap>
                    {item.name}
                  </Typography>
                  <Typography
                    sx={{ fontSize: 12, color: "text.secondary" }}
                    noWrap
                  >
                    {item.position || "-"}
                  </Typography>
                  <Typography
                    sx={{ fontSize: 12, color: "text.secondary" }}
                    noWrap
                  >
                    {item.department || "-"}
                  </Typography>
                </Box>

                {status && (
                  <Box
                    sx={{
                      flexShrink: 0,
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                    }}
                  >
                    <Box
                      sx={{
                        px: 1.5,
                        py: 0.75,
                        borderRadius: 1,
                        bgcolor: status.bg,
                        color: status.color,
                        fontWeight: 700,
                        fontSize: 12.5,
                        whiteSpace: "nowrap",
                      }}
                    >
                      {status.label}
                    </Box>
                    {until && item.today_status !== "PRESENT" && (
                      <Typography
                        color="text.secondary"
                        mt={0.5}
                        sx={{
                          fontSize: 9,
                          textAlign: "center",
                          whiteSpace: "nowrap",
                        }}
                      >
                        s/d {until}
                      </Typography>
                    )}
                  </Box>
                )}
              </Card>
            );
          })
        )}
      </Stack>
    </Box>
  );
}
