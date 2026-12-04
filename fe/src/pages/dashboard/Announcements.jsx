import { useEffect, useState } from "react";
import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Stack,
  Typography,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  FormControlLabel,
  Switch,
  Grid,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  TablePagination,
  IconButton,
  Tooltip,
  InputAdornment,
  CircularProgress,
} from "@mui/material";

import AddIcon from "@mui/icons-material/Add";
import EditIcon from "@mui/icons-material/Edit";
import DeleteIcon from "@mui/icons-material/Delete";
import SearchIcon from "@mui/icons-material/Search";
import RefreshIcon from "@mui/icons-material/Refresh";

import announcementService from "../../services/announcementService";

const initialForm = {
  title: "",
  description: "",
  url: "",
  is_active: true,
  start_date: "",
  end_date: "",
};

export default function Announcements() {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(null);

  const [open, setOpen] = useState(false);
  const [editId, setEditId] = useState(null);

  const [form, setForm] = useState(initialForm);
  const [imageFile, setImageFile] = useState(null);
  const [preview, setPreview] = useState("");

  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);

  const loadData = async () => {
    try {
      setLoading(true);
      const result = await announcementService.getAll();
      setData(result.data || []);
    } catch (err) {
      console.error("GET ANNOUNCEMENTS ERROR:", err);
      alert(err.response?.data?.message || "Gagal mengambil data pengumuman.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const formatDate = (date) => {
    if (!date) return "-";
    const clean = String(date).substring(0, 10);
    const [year, month, day] = clean.split("-");
    return `${day}/${month}/${year}`;
  };

  const getImageUrl = (url) => {
    if (!url) return "";
    if (/^https?:\/\//i.test(url)) return url;

    return `${window.location.origin}${url.startsWith("/") ? "" : "/"}${url}`;
  };

  const handleChange = (e) => {
    const { name, value, checked, type } = e.target;

    setForm((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  const resetForm = () => {
    if (preview.startsWith("blob:")) {
      URL.revokeObjectURL(preview);
    }

    setForm(initialForm);
    setImageFile(null);
    setPreview("");
    setEditId(null);
  };

  const handleOpenAdd = () => {
    resetForm();
    setOpen(true);
  };

  const handleOpenEdit = (item) => {
    resetForm();

    setEditId(item.id);
    setForm({
      title: item.title || "",
      description: item.description || "",
      url: item.url || "",
      is_active: Boolean(item.is_active),
      start_date: item.start_date
        ? String(item.start_date).substring(0, 10)
        : "",
      end_date: item.end_date ? String(item.end_date).substring(0, 10) : "",
    });

    setPreview(getImageUrl(item.image_url));
    setOpen(true);
  };

  const handleClose = () => {
    if (saving) return;
    setOpen(false);
    resetForm();
  };

  const handleImageChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      alert("File harus berupa gambar.");
      return;
    }

    if (preview.startsWith("blob:")) {
      URL.revokeObjectURL(preview);
    }

    setImageFile(file);
    setPreview(URL.createObjectURL(file));
    e.target.value = "";
  };

  const handleSubmit = async () => {
    if (!form.title.trim()) {
      alert("Announcement title is required.");
      return;
    }

    try {
      setSaving(true);

      const formData = new FormData();

      formData.append("title", form.title.trim());
      formData.append("description", form.description || "");
      formData.append("url", form.url || "");
      formData.append("is_active", String(form.is_active));
      formData.append("start_date", form.start_date || "");
      formData.append("end_date", form.end_date || "");

      if (imageFile) {
        formData.append("image", imageFile);
      }

      if (editId) {
        await announcementService.update(editId, formData);
      } else {
        await announcementService.create(formData);
      }

      setOpen(false);
      resetForm();
      await loadData();

      alert(
        editId
          ? "Announcement berhasil diperbarui."
          : "Announcement berhasil dibuat.",
      );
    } catch (err) {
      console.error("SAVE ANNOUNCEMENT ERROR:", err);
      alert(err.response?.data?.message || "Gagal menyimpan announcement.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item) => {
    const confirmed = window.confirm(
      `Yakin ingin menghapus announcement "${item.title}"?\n\nData dan gambar pengumuman akan dihapus.`,
    );

    if (!confirmed) return;

    try {
      setDeleting(item.id);

      await announcementService.delete(item.id);

      await loadData();
      alert("Announcement berhasil dihapus.");
    } catch (err) {
      console.error("DELETE ANNOUNCEMENT ERROR:", err);
      alert(err.response?.data?.message || "Gagal menghapus announcement.");
    } finally {
      setDeleting(null);
    }
  };

  const handleToggleStatus = async (item) => {
    try {
      await announcementService.updateStatus(item.id, !item.is_active);

      await loadData();
    } catch (err) {
      console.error("UPDATE STATUS ERROR:", err);
      alert("Gagal memperbarui status.");
    }
  };

  const filteredData = data.filter((item) => {
    const keyword = search.toLowerCase();

    return (
      (item.title || "").toLowerCase().includes(keyword) ||
      (item.description || "").toLowerCase().includes(keyword) ||
      (item.url || "").toLowerCase().includes(keyword)
    );
  });

  const paginatedData = filteredData.slice(
    page * rowsPerPage,
    page * rowsPerPage + rowsPerPage,
  );

  return (
    <Box>
      <Card>
        <CardContent>
          <Stack
            direction={{ xs: "column", sm: "row" }}
            justifyContent="space-between"
            spacing={2}
            sx={{ mb: 2 }}
          >
            <TextField
              size="small"
              placeholder="Search announcement..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(0);
              }}
              sx={{ width: { xs: "100%", sm: 320 } }}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchIcon />
                  </InputAdornment>
                ),
              }}
            />

            <Button
              variant="outlined"
              startIcon={<RefreshIcon />}
              onClick={loadData}
              disabled={loading}
            >
              Refresh
            </Button>
            <Button
              variant="contained"
              startIcon={<AddIcon />}
              onClick={handleOpenAdd}
            >
              Add Announcement
            </Button>
          </Stack>

          <TableContainer component={Paper} variant="outlined">
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>No.</TableCell>
                  <TableCell>Banner</TableCell>
                  <TableCell>Announcement</TableCell>
                  <TableCell>Period</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell align="center">Action</TableCell>
                </TableRow>
              </TableHead>

              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={6} align="center" sx={{ py: 5 }}>
                      <CircularProgress size={28} />
                      <Typography variant="body2" sx={{ mt: 1 }}>
                        Loading announcements...
                      </Typography>
                    </TableCell>
                  </TableRow>
                ) : paginatedData.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} align="center" sx={{ py: 5 }}>
                      <Typography color="text.secondary">
                        No announcements found.
                      </Typography>
                    </TableCell>
                  </TableRow>
                ) : (
                  paginatedData.map((item, index) => (
                    <TableRow key={item.id} hover>
                      <TableCell>{page * rowsPerPage + index + 1}</TableCell>

                      <TableCell>
                        {item.image_url ? (
                          <Box
                            component="img"
                            src={getImageUrl(item.image_url)}
                            alt={item.title}
                            sx={{
                              width: 75,
                              height: 55,
                              objectFit: "cover",
                              borderRadius: 1,
                            }}
                          />
                        ) : (
                          <Typography variant="caption" color="text.secondary">
                            No image
                          </Typography>
                        )}
                      </TableCell>

                      <TableCell sx={{ minWidth: 220, maxWidth: 350 }}>
                        <Typography fontWeight={600}>{item.title}</Typography>

                        <Typography
                          variant="body2"
                          color="text.secondary"
                          sx={{
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            display: "-webkit-box",
                            WebkitLineClamp: 2,
                            WebkitBoxOrient: "vertical",
                          }}
                        >
                          {item.description || "-"}
                        </Typography>

                        {item.url && (
                          <Typography
                            variant="caption"
                            color="primary"
                            sx={{
                              display: "block",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {item.url}
                          </Typography>
                        )}
                      </TableCell>

                      <TableCell sx={{ minWidth: 150 }}>
                        <Typography variant="body2">
                          {formatDate(item.start_date)}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          sampai {formatDate(item.end_date)}
                        </Typography>
                      </TableCell>

                      <TableCell>
                        <Stack spacing={1} alignItems="flex-start">
                          <Chip
                            label={item.is_active ? "Active" : "Inactive"}
                            size="small"
                            color={item.is_active ? "success" : "default"}
                          />

                          <Button
                            size="small"
                            color={item.is_active ? "error" : "success"}
                            onClick={() => handleToggleStatus(item)}
                            sx={{ textTransform: "none" }}
                          >
                            {item.is_active ? "Deactivate" : "Activate"}
                          </Button>
                        </Stack>
                      </TableCell>

                      <TableCell align="center">
                        <Stack
                          direction="row"
                          justifyContent="center"
                          spacing={0.5}
                        >
                          <Tooltip title="Edit">
                            <IconButton
                              color="primary"
                              size="small"
                              onClick={() => handleOpenEdit(item)}
                            >
                              <EditIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>

                          <Tooltip title="Delete">
                            <span>
                              <IconButton
                                color="error"
                                size="small"
                                disabled={deleting === item.id}
                                onClick={() => handleDelete(item)}
                              >
                                {deleting === item.id ? (
                                  <CircularProgress size={18} />
                                ) : (
                                  <DeleteIcon fontSize="small" />
                                )}
                              </IconButton>
                            </span>
                          </Tooltip>
                        </Stack>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </TableContainer>

          <TablePagination
            component="div"
            count={filteredData.length}
            page={page}
            onPageChange={(e, newPage) => setPage(newPage)}
            rowsPerPage={rowsPerPage}
            onRowsPerPageChange={(e) => {
              setRowsPerPage(parseInt(e.target.value, 10));
              setPage(0);
            }}
            rowsPerPageOptions={[5, 10, 25, 50]}
          />
        </CardContent>
      </Card>

      <Dialog open={open} onClose={handleClose} fullWidth maxWidth="md">
        <DialogTitle>
          {editId ? "Edit Announcement" : "Add Announcement"}
        </DialogTitle>

        <DialogContent dividers>
          <Grid container spacing={2} sx={{ pt: 1 }}>
            <Grid size={{ xs: 12 }}>
              <TextField
                fullWidth
                required
                label="Announcement Title"
                name="title"
                value={form.title}
                onChange={handleChange}
              />
            </Grid>

            <Grid size={{ xs: 12 }}>
              <TextField
                fullWidth
                multiline
                minRows={3}
                label="Description"
                name="description"
                value={form.description}
                onChange={handleChange}
              />
            </Grid>

            <Grid size={{ xs: 12 }}>
              <Typography variant="subtitle2" sx={{ mb: 1 }}>
                Announcement Banner
              </Typography>

              <Button variant="outlined" component="label">
                Choose Image
                <input
                  hidden
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleImageChange}
                />
              </Button>

              {imageFile && (
                <Typography
                  variant="body2"
                  color="text.secondary"
                  sx={{ mt: 1 }}
                >
                  {imageFile.name}
                </Typography>
              )}

              {preview && (
                <Box
                  component="img"
                  src={preview}
                  alt="Announcement preview"
                  sx={{
                    mt: 2,
                    width: "100%",
                    maxHeight: 260,
                    objectFit: "cover",
                    borderRadius: 2,
                  }}
                />
              )}

              {editId && preview && !imageFile && (
                <Typography
                  variant="caption"
                  color="text.secondary"
                  display="block"
                  sx={{ mt: 1 }}
                >
                  Existing banner. Choose another image to replace it.
                </Typography>
              )}
            </Grid>

            <Grid size={{ xs: 12 }}>
              <TextField
                fullWidth
                label="News URL / Destination Link"
                name="url"
                value={form.url}
                onChange={handleChange}
                placeholder="https://..."
              />
            </Grid>

            <Grid size={{ xs: 12, md: 6 }}>
              <TextField
                fullWidth
                type="date"
                label="Start Date"
                name="start_date"
                value={form.start_date}
                onChange={handleChange}
                slotProps={{
                  inputLabel: { shrink: true },
                }}
              />
            </Grid>

            <Grid size={{ xs: 12, md: 6 }}>
              <TextField
                fullWidth
                type="date"
                label="End Date"
                name="end_date"
                value={form.end_date}
                onChange={handleChange}
                slotProps={{
                  inputLabel: { shrink: true },
                }}
              />
            </Grid>

            <Grid size={{ xs: 12 }}>
              <FormControlLabel
                control={
                  <Switch
                    checked={form.is_active}
                    onChange={handleChange}
                    name="is_active"
                  />
                }
                label={
                  form.is_active
                    ? "Announcement Active"
                    : "Announcement Inactive"
                }
              />
            </Grid>
          </Grid>
        </DialogContent>

        <DialogActions>
          <Button onClick={handleClose} disabled={saving}>
            Cancel
          </Button>

          <Button variant="contained" onClick={handleSubmit} disabled={saving}>
            {saving
              ? "Saving..."
              : editId
                ? "Update Announcement"
                : "Save Announcement"}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
