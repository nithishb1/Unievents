const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const dotenv = require('dotenv');
const Event = require('./back_end/models/Event');
const User = require('./back_end/models/User');

dotenv.config();

// Helper: get a future date N days from now
function futureDate(days) {
    const d = new Date();
    d.setDate(d.getDate() + days);
    d.setHours(9, 0, 0, 0);
    return d;
}

const seedDB = async () => {
    try {
        await mongoose.connect(process.env.MONGO_URI, {
            useNewUrlParser: true,
            useUnifiedTopology: true
        });
        console.log('MongoDB Connected for Seeding');

        // Clear existing data
        await Event.deleteMany({});
        await User.deleteMany({});
        console.log('Cleared existing data');

        // Create admin user with hashed password
        const salt = await bcrypt.genSalt(10);
        const adminPass = await bcrypt.hash('admin123', salt);
        const studentPass = await bcrypt.hash('student123', salt);

        const admin = await User.create({
            name: 'Admin User',
            email: 'admin@unievent.com',
            password: adminPass,
            role: 'admin',
            department: 'Administration'
        });

        const student = await User.create({
            name: 'Student User',
            email: 'student@unievent.com',
            password: studentPass,
            role: 'student',
            department: 'Computer Science',
            interests: ['AI', 'Web Dev', 'Hackathons']
        });

        console.log('Users created:');
        console.log('  Admin  → admin@unievent.com / admin123');
        console.log('  Student → student@unievent.com / student123');

        const events = [
            {
                title: "AI & Machine Learning Workshop",
                description: "A hands-on workshop covering neural networks, deep learning frameworks (TensorFlow, PyTorch), and practical applications. Build your first image classifier in just 4 hours! Perfect for beginners and intermediate learners.",
                category: "Workshop",
                domain: ["AI", "Machine Learning"],
                date: futureDate(3),
                startTime: "10:00",
                endTime: "14:00",
                mode: "Offline",
                format: "In-Person",
                venue: "CS Auditorium, JNTU Campus",
                city: "Hyderabad",
                state: "Telangana",
                latitude: 17.4933,
                longitude: 78.3915,
                organizerName: "JNTU Tech Society",
                organizerEmail: "techsoc@jntu.ac.in",
                organizerContact: "+91 9876543210",
                bannerImage: "https://images.unsplash.com/photo-1555949963-aa79dcee981c?auto=format&fit=crop&w=1920&q=80",
                maxParticipants: 100,
                featured: true,
                registrationsCount: 45,
                tags: ["AI", "Workshop", "Beginner Friendly"],
                createdBy: admin._id
            },
            {
                title: "National Level Hackathon 2026",
                description: "48-hour national level hackathon with cash prizes worth ₹5,00,000. Themes include HealthTech, FinTech, EdTech, and Sustainability. Teams of 2-4 members. Meals and accommodation provided for outstation participants.",
                category: "Hackathon",
                domain: ["Full Stack", "IoT", "Blockchain"],
                date: futureDate(7),
                startTime: "09:00",
                endTime: "21:00",
                mode: "Offline",
                format: "In-Person",
                venue: "Innovation Hub, IIT Delhi",
                city: "New Delhi",
                state: "Delhi",
                latitude: 28.5454,
                longitude: 77.1931,
                organizerName: "IIT Delhi Innovation Cell",
                organizerEmail: "hackathon@iitd.ac.in",
                organizerContact: "+91 9988776655",
                bannerImage: "https://images.unsplash.com/photo-1504384764586-bb4cdc1707b0?auto=format&fit=crop&w=1920&q=80",
                maxParticipants: 500,
                featured: true,
                registrationsCount: 234,
                tags: ["Hackathon", "National", "Cash Prizes"],
                createdBy: admin._id
            },
            {
                title: "Cloud Computing Seminar",
                description: "Expert seminar on AWS, Azure, and Google Cloud Platform. Learn about serverless architecture, containerization with Docker & Kubernetes, and CI/CD pipelines. Industry professionals from top MNCs as guest speakers.",
                category: "Seminar",
                domain: ["Cloud", "DevOps"],
                date: futureDate(5),
                startTime: "14:00",
                endTime: "17:00",
                mode: "Offline",
                format: "In-Person",
                venue: "Seminar Hall B, IIIT Bangalore",
                city: "Bangalore",
                state: "Karnataka",
                latitude: 12.9716,
                longitude: 77.5946,
                organizerName: "IIIT-B Cloud Club",
                organizerEmail: "cloud@iiitb.ac.in",
                bannerImage: "https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=1920&q=80",
                maxParticipants: 200,
                featured: false,
                registrationsCount: 89,
                tags: ["Cloud", "AWS", "DevOps"],
                createdBy: admin._id
            },
            {
                title: "Web3 & Blockchain Conference",
                description: "A full-day conference exploring decentralized applications, smart contracts with Solidity, NFT technology, and the future of Web3. Featuring live demos and networking opportunities with blockchain startups.",
                category: "Conference",
                domain: ["Blockchain", "Web3"],
                date: futureDate(10),
                startTime: "09:00",
                endTime: "18:00",
                mode: "Offline",
                format: "In-Person",
                venue: "Convention Center, T-Hub",
                city: "Hyderabad",
                state: "Telangana",
                latitude: 17.4435,
                longitude: 78.3772,
                organizerName: "T-Hub Blockchain Initiative",
                organizerEmail: "blockchain@thub.co",
                organizerContact: "+91 8899776655",
                bannerImage: "https://images.unsplash.com/photo-1639762681485-074b7f938ba0?auto=format&fit=crop&w=1920&q=80",
                maxParticipants: 300,
                featured: true,
                registrationsCount: 156,
                tags: ["Blockchain", "Web3", "Conference"],
                createdBy: admin._id
            },
            {
                title: "Data Science with Python - Beginner Bootcamp",
                description: "5-day online bootcamp covering Python for Data Science, Pandas, NumPy, data visualization with Matplotlib/Seaborn, and introductory machine learning. Certificate provided upon completion.",
                category: "Workshop",
                domain: ["Data Science", "Python"],
                date: futureDate(14),
                startTime: "10:00",
                endTime: "13:00",
                mode: "Online",
                format: "Virtual",
                venue: "Online (Google Meet)",
                meetingLink: "https://meet.google.com/abc-defg-hij",
                city: "Virtual Event",
                organizerName: "DataVerse Community",
                organizerEmail: "hello@dataverse.in",
                bannerImage: "https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=1920&q=80",
                maxParticipants: 1000,
                featured: false,
                registrationsCount: 312,
                tags: ["Python", "Data Science", "Online"],
                createdBy: admin._id
            },
            {
                title: "Cybersecurity Awareness Tech Talk",
                description: "Learn about ethical hacking, penetration testing, OWASP Top 10 vulnerabilities, and how to secure web applications. Live hacking demo included! Guest speaker from Hack The Box.",
                category: "Tech Talk",
                domain: ["Cybersecurity", "Ethical Hacking"],
                date: futureDate(2),
                startTime: "16:00",
                endTime: "18:00",
                mode: "Offline",
                format: "In-Person",
                venue: "Lecture Hall 3, VIT Vellore",
                city: "Vellore",
                state: "Tamil Nadu",
                latitude: 12.9692,
                longitude: 79.1559,
                organizerName: "VIT Cyber Cell",
                organizerEmail: "cybercell@vit.ac.in",
                bannerImage: "https://images.unsplash.com/photo-1550751827-4bd374c3f58b?auto=format&fit=crop&w=1920&q=80",
                maxParticipants: 150,
                featured: false,
                registrationsCount: 67,
                tags: ["Cybersecurity", "Hacking", "Security"],
                createdBy: admin._id
            },
            {
                title: "Startup Pitch Competition",
                description: "Present your startup idea to a panel of VCs and angel investors. Top 3 ideas get seed funding up to ₹10 lakhs. Open to all college students across India. Prior registration mandatory.",
                category: "Conference",
                domain: ["Entrepreneurship", "Business"],
                date: futureDate(21),
                startTime: "10:00",
                endTime: "17:00",
                mode: "Offline",
                format: "In-Person",
                venue: "Startup Ecosystem Hall, ISB",
                city: "Hyderabad",
                state: "Telangana",
                latitude: 17.4258,
                longitude: 78.5481,
                organizerName: "ISB Entrepreneurship Cell",
                organizerEmail: "ecell@isb.edu",
                bannerImage: "https://images.unsplash.com/photo-1559136555-9303baea8ebd?auto=format&fit=crop&w=1920&q=80",
                maxParticipants: 50,
                featured: false,
                registrationsCount: 28,
                tags: ["Startup", "Pitch", "Funding"],
                createdBy: admin._id
            },
            {
                title: "React & Next.js Masterclass",
                description: "Deep dive into modern React patterns, hooks, Server Components, Next.js App Router, and full stack development with Prisma ORM. Build a production-ready app during the workshop. Intermediate level.",
                category: "Workshop",
                domain: ["Web Dev", "React"],
                date: futureDate(12),
                startTime: "09:30",
                endTime: "16:30",
                mode: "Offline",
                format: "In-Person",
                venue: "Lab Block 2, BITS Pilani",
                city: "Pilani",
                state: "Rajasthan",
                latitude: 28.3643,
                longitude: 75.5876,
                organizerName: "BITS Developer Community",
                organizerEmail: "devcom@bits-pilani.ac.in",
                bannerImage: "https://images.unsplash.com/photo-1633356122544-f134324a6cee?auto=format&fit=crop&w=1920&q=80",
                maxParticipants: 80,
                featured: true,
                registrationsCount: 72,
                tags: ["React", "Next.js", "Workshop"],
                createdBy: admin._id
            }
        ];

        // Save events one by one to trigger pre-save hooks (GeoJSON population)
        for (const eventData of events) {
            const event = new Event(eventData);
            await event.save();
        }
        console.log(`${events.length} events seeded successfully!`);
        console.log('\nSeed complete! You can now log in:');
        console.log('  Admin:   admin@unievent.com / admin123');
        console.log('  Student: student@unievent.com / student123');

        process.exit();
    } catch (err) {
        console.error('Seed error:', err);
        process.exit(1);
    }
};

seedDB();
