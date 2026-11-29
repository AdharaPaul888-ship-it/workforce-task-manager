const mongoose = require('./backend/node_modules/mongoose');
const Notification = require('./backend/models/Notification');
const Tenant = require('./backend/models/Tenant');
const User = require('./backend/models/User');

async function seed() {
  await mongoose.connect('mongodb://127.0.0.1:27017/workforce_os');
  console.log('Connected to MongoDB workforce_os');

  const tenants = await Tenant.find({});
  for (const tenant of tenants) {
    // Delete existing to prevent duplicate
    await Notification.deleteMany({ tenant: tenant._id });

    const adminUser = await User.findOne({ tenant: tenant._id });

    const sampleNotifications = [
      {
        tenant: tenant._id,
        sender: adminUser ? adminUser._id : null,
        senderName: 'HR & Executive Office',
        title: 'Company-Wide Town Hall & Performance Milestone Announcement',
        message: 'Dear Team, please join our executive briefing this Thursday at 3:00 PM regarding Q4 achievements and upcoming company holiday schedules.',
        category: 'announcement',
        type: 'announcement',
        priority: 'Normal',
        isBroadcast: true,
        linkTab: 'notifications',
        readBy: []
      },
      {
        tenant: tenant._id,
        sender: adminUser ? adminUser._id : null,
        senderName: 'Task Dispatcher',
        title: 'Approaching Task Deadline: API Integration & Testing Suite',
        message: 'High priority task "Core Engine API Documentation" is due in less than 24 hours. Please update task progress or request timeline extension.',
        category: 'deadline',
        type: 'alert',
        priority: 'Urgent',
        isBroadcast: true,
        linkTab: 'tasks',
        readBy: []
      },
      {
        tenant: tenant._id,
        sender: adminUser ? adminUser._id : null,
        senderName: 'Attendance Automation Engine',
        title: 'Daily Attendance Status: Late Check-In Recorded',
        message: 'Office entry was logged at 09:35 AM (+20m grace period exceeded). Please ensure regular check-in compliance.',
        category: 'attendance',
        type: 'reminder',
        priority: 'High',
        isBroadcast: true,
        linkTab: 'attendance',
        readBy: []
      },
      {
        tenant: tenant._id,
        sender: adminUser ? adminUser._id : null,
        senderName: 'Leave Approval Console',
        title: 'Leave Request Approved: 2 Days Casual Leave',
        message: 'Your recent leave application has been reviewed and approved by your departmental manager. Balance updated automatically.',
        category: 'leave',
        type: 'update',
        priority: 'Normal',
        isBroadcast: true,
        linkTab: 'leave',
        readBy: []
      },
      {
        tenant: tenant._id,
        sender: adminUser ? adminUser._id : null,
        senderName: 'Finance & Payroll Hub',
        title: 'Monthly Salary Disbursed (November 2026)',
        message: 'Your net salary for November has been successfully calculated and disbursed via Bank Transfer. Electronic payslip is now available for download.',
        category: 'payroll',
        type: 'update',
        priority: 'Normal',
        isBroadcast: true,
        linkTab: 'payroll',
        readBy: []
      },
      {
        tenant: tenant._id,
        sender: adminUser ? adminUser._id : null,
        senderName: 'Talent Acquisition',
        title: 'New Candidate Application: Lead Frontend Engineer',
        message: 'Candidate "Tanvir Ahmed" submitted their resume for the active Job Opening. Review applicant profile in Recruitment portal.',
        category: 'recruitment',
        type: 'alert',
        priority: 'Low',
        isBroadcast: true,
        linkTab: 'recruitment',
        readBy: []
      }
    ];

    await Notification.insertMany(sampleNotifications);
    console.log(`Successfully seeded 6 live notifications for ${tenant.name} (${tenant.code})`);
  }

  const total = await Notification.countDocuments({});
  console.log(`Total notifications in MongoDB now: ${total}`);
  process.exit(0);
}

seed().catch(err => {
  console.error('Seed error:', err);
  process.exit(1);
});
