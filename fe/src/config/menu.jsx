import DashboardIcon from "@mui/icons-material/Dashboard";
import LocationOnIcon from "@mui/icons-material/LocationOn";
import GroupsIcon from "@mui/icons-material/Groups";
import SettingsIcon from "@mui/icons-material/Settings";
import CalendarMonthIcon from "@mui/icons-material/CalendarMonth";
import CampaignIcon from "@mui/icons-material/Campaign";
import AssignmentIndIcon from "@mui/icons-material/AssignmentInd";
import AccountBalanceWalletIcon from "@mui/icons-material/AccountBalanceWallet";
import ReceiptLongIcon from "@mui/icons-material/ReceiptLong";
import PercentIcon from "@mui/icons-material/Percent";
import FlightTakeoffIcon from "@mui/icons-material/FlightTakeoff";
import DescriptionIcon from "@mui/icons-material/Description";

const menu = [
  {
    title: "Dashboard",
    translationKey: "menu.dashboard",
    icon: <DashboardIcon />,
    path: "/dashboard",
    section: "overview",
  },
  {
    title: "Attendance",
    translationKey: "menu.attendance",
    icon: <LocationOnIcon />,
    path: "/admin/attendance",
    section: "management",
    badgeKey: "attendanceCorrection",
  },
  {
    title: "Employees",
    translationKey: "menu.employees",
    icon: <GroupsIcon />,
    path: "/admin/employees",
    section: "management",
  },
  {
    title: "Late Compensation",
    translationKey: "menu.lateCompensation",
    path: "/admin/attendance/late-compensation",
    icon: <CalendarMonthIcon />,
    section: "management",
  },
  {
    title: "Request",
    translationKey: "menu.request",
    icon: <AssignmentIndIcon />,
    section: "management",
    children: [
      {
        title: "Leave",
        translationKey: "menu.leave",
        icon: <CalendarMonthIcon />,
        path: "/admin/leave-history",
        badgeKey: "leave",
      },
      {
        title: "Pay Slip",
        translationKey: "menu.paySlip",
        icon: <DescriptionIcon />,
        path: "/admin/pay-slip-requests",
        badgeKey: "paySlip",
      },
    ],
  },
  {
    title: "Business Trip",
    translationKey: "menu.businessTrip",
    icon: <FlightTakeoffIcon />,
    path: "/business-trips",
    section: "management",
    badgeKey: "businessTrip",
  },
  {
    title: "Business Trip Approval",
    translationKey: "menu.businessTripApproval",
    icon: <FlightTakeoffIcon />,
    path: "/business-trip/finance",
    section: "management",
    badgeKey: "businessTripFinance",
  },
  {
    title: "Payroll",
    translationKey: "menu.payroll",
    icon: <AccountBalanceWalletIcon />,
    path: "/payroll",
    section: "management",
    badgeKey: "payroll",
  },
  {
    title: "Payroll Details",
    translationKey: "menu.payrollDetails",
    icon: <ReceiptLongIcon />,
    path: "/payroll/details",
    section: "management",
  },
  {
    title: "Master TER",
    translationKey: "menu.masterTER",
    icon: <PercentIcon />,
    path: "/master-ter",
    section: "management",
  },
  {
    title: "Announcements",
    translationKey: "menu.announcements",
    icon: <CampaignIcon />,
    path: "/admin/announcements",
    section: "system",
  },
  {
    title: "Settings",
    translationKey: "menu.settings",
    icon: <SettingsIcon />,
    path: "/admin/settings",
    section: "system",
  },
];

export default menu;
