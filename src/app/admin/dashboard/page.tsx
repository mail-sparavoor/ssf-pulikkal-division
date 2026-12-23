import prisma from "@/lib/prisma";
import Link from "next/link";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { Newspaper, Image as ImageIcon, Settings, Clock, Ticket, Users, Droplets, Calendar, Building2, Layers } from "lucide-react";

export const dynamic = 'force-dynamic';

export default async function AdminDashboard() {
    const session = await getServerSession(authOptions);
    const userRole = (session?.user as any)?.role || "SUPER_ADMIN";
    const userPermissions: string[] = (session?.user as any)?.permissions || [];

    if (userRole === "SECRETARIAT") {
        const cards: Array<{ name: string; value: string | number; subtitle?: string; href: string; icon: React.ReactNode }> = [];

        if (userPermissions.includes("/admin/members")) {
            const count = await prisma.member.count().catch(() => 0);
            cards.push({ name: "Members Directory", value: count, subtitle: "Total Members", href: "/admin/members", icon: <Users size={20} /> });
        }
        if (userPermissions.includes("/admin/committee")) {
            const count = await prisma.committeeMember.count().catch(() => 0);
            cards.push({ name: "Committee", value: count, subtitle: "Committee Members", href: "/admin/committee", icon: <Users size={20} /> });
        }
        if (userPermissions.includes("/admin/meetings")) {
            const count = await prisma.meeting.count().catch(() => 0);
            cards.push({ name: "Meetings", value: count, subtitle: "Scheduled Meetings", href: "/admin/meetings", icon: <Calendar size={20} /> });
        }
        if (userPermissions.includes("/admin/councillors")) {
            const total = await prisma.councillor.count().catch(() => 0);
            const admitted = await prisma.councillor.count({ where: { isAdmitted: true } }).catch(() => 0);
            cards.push({ name: "Students Council", value: `${admitted}/${total}`, subtitle: "Admitted Delegates", href: "/admin/councillors", icon: <Ticket size={20} /> });
        }
        if (userPermissions.includes("/admin/payasam-challenge")) {
            const count = await prisma.payasamOrder.count().catch(() => 0);
            cards.push({ name: "Payasam Challenge", value: count, subtitle: "Total Orders", href: "/admin/payasam-challenge", icon: <Droplets size={20} /> });
        }
        if (userPermissions.includes("/admin/entities")) {
            const secCount = await prisma.sector.count().catch(() => 0);
            const unitCount = await prisma.unit.count().catch(() => 0);
            cards.push({ name: "Entities", value: `${secCount} / ${unitCount}`, subtitle: "Sectors / Units", href: "/admin/entities", icon: <Building2 size={20} /> });
        }
        if (userPermissions.includes("/admin/campaigns")) {
            const count = await prisma.campaign.count().catch(() => 0);
            cards.push({ name: "Campaigns & Portal", value: count, subtitle: "Active Campaigns", href: "/admin/campaigns", icon: <Layers size={20} /> });
        }
        if (userPermissions.includes("/admin/events")) {
            const count = await prisma.event.count().catch(() => 0);
            cards.push({ name: "Events Manager", value: count, subtitle: "Total Events", href: "/admin/events", icon: <Calendar size={20} /> });
        }
        if (userPermissions.includes("/admin/news")) {
            const count = await prisma.news.count().catch(() => 0);
            cards.push({ name: "News Articles", value: count, subtitle: "Published News", href: "/admin/news", icon: <Newspaper size={20} /> });
        }
        if (userPermissions.includes("/admin/gallery")) {
            const count = await prisma.gallery.count().catch(() => 0);
            cards.push({ name: "Gallery Images", value: count, subtitle: "Total Images", href: "/admin/gallery", icon: <ImageIcon size={20} /> });
        }
        if (userPermissions.includes("/admin/settings")) {
            cards.push({ name: "Section Editor", value: "Settings", subtitle: "Website Sections", href: "/admin/settings", icon: <Settings size={20} /> });
        }

        return (
            <div className="space-y-10">
                <div className="border-b border-gray-100 pb-6">
                    <p className="text-xs font-bold uppercase tracking-[0.2em] text-gray-400 mb-2">
                        Secretariat Panel
                    </p>
                    <h1 className="text-3xl font-display font-medium text-black tracking-tight">
                        Welcome, {session?.user?.name || "Secretariat"}
                    </h1>
                </div>

                {cards.length === 0 ? (
                    <div className="bg-white border border-gray-100 rounded-xl p-10 text-center text-sm text-gray-400">
                        No modules assigned to your account yet. Contact Super Admin.
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        {cards.map((stat) => (
                            <Link
                                key={stat.name}
                                href={stat.href}
                                className="group bg-white border border-gray-100 rounded-xl p-7 flex items-center justify-between hover:border-black transition-all"
                            >
                                <div>
                                    <p className="text-xs font-bold uppercase tracking-widest text-gray-400 mb-2">
                                        {stat.name}
                                    </p>
                                    <p className="text-3xl font-display font-medium text-black">
                                        {stat.value}
                                    </p>
                                    {stat.subtitle && (
                                        <p className="text-xs font-semibold text-emerald-600 mt-1">
                                            {stat.subtitle}
                                        </p>
                                    )}
                                </div>
                                <div className="text-gray-300 group-hover:text-black transition-colors">
                                    {stat.icon}
                                </div>
                            </Link>
                        ))}
                    </div>
                )}
            </div>
        );
    }

    let newsCount = 0;
    let galleryCount = 0;
    let councillorCount = 0;
    let admittedCount = 0;
    let recentNews: any[] = [];

    try {
        newsCount = await prisma.news.count();
        galleryCount = await prisma.gallery.count();
        councillorCount = await prisma.councillor.count();
        admittedCount = await prisma.councillor.count({ where: { isAdmitted: true } });
        recentNews = await prisma.news.findMany({
            orderBy: { createdAt: "desc" },
            take: 5,
        });
    } catch (err) {
        console.warn("Could not load AdminDashboard data:", err);
    }

    const stats = [
        {
            name: "Council Delegates",
            value: `${admittedCount}/${councillorCount}`,
            subtitle: `${councillorCount > 0 ? Math.round((admittedCount / councillorCount) * 100) : 0}% Admitted`,
            href: "/admin/councillors",
            icon: <Ticket size={20} />
        },
        { name: "News Articles", value: newsCount, href: "/admin/news", icon: <Newspaper size={20} /> },
        { name: "Gallery Images", value: galleryCount, href: "/admin/gallery", icon: <ImageIcon size={20} /> },
    ];

    return (
        <div className="space-y-12">
            {/* Header */}
            <div className="border-b border-gray-100 pb-8">
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-gray-400 mb-3">Control Panel</p>
                <h1 className="text-4xl font-display font-medium text-black tracking-tight">Dashboard</h1>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {stats.map((stat) => (
                    <Link key={stat.name} href={stat.href} className="group bg-white border border-gray-100 rounded-xl p-8 flex items-center justify-between hover:border-black transition-all">
                        <div>
                            <p className="text-xs font-bold uppercase tracking-widest text-gray-400 mb-3">{stat.name}</p>
                            <p className="text-4xl font-display font-medium text-black">{stat.value}</p>
                            {stat.subtitle && (
                                <p className="text-xs font-semibold text-emerald-600 mt-1">{stat.subtitle}</p>
                            )}
                        </div>
                        <div className="text-gray-200 group-hover:text-black transition-colors">
                            {stat.icon}
                        </div>
                    </Link>
                ))}
            </div>

            {/* Quick Actions */}
            <div>
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-gray-400 mb-6">Quick Actions</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                    <Link href="/admin/payasam-challenge"
                        className="group border border-gray-100 rounded-xl p-6 hover:bg-black hover:border-black transition-all">
                        <div className="text-emerald-600 group-hover:text-emerald-400 mb-4 transition-colors">
                            <Droplets size={22} />
                        </div>
                        <p className="font-medium text-black group-hover:text-white transition-colors text-sm">Payasam Challenge</p>
                    </Link>
                    <Link href="/admin/councillors"
                        className="group border border-gray-100 rounded-xl p-6 hover:bg-black hover:border-black transition-all">
                        <div className="text-gray-300 group-hover:text-white mb-4 transition-colors">
                            <Ticket size={22} />
                        </div>
                        <p className="font-medium text-black group-hover:text-white transition-colors text-sm">Council Admissions</p>
                    </Link>
                    <Link href="/admin/news/new"
                        className="group border border-gray-100 rounded-xl p-6 hover:bg-black hover:border-black transition-all">
                        <div className="text-gray-300 group-hover:text-white mb-4 transition-colors">
                            <Newspaper size={22} />
                        </div>
                        <p className="font-medium text-black group-hover:text-white transition-colors text-sm">Add News Article</p>
                    </Link>
                    <Link href="/admin/gallery"
                        className="group border border-gray-100 rounded-xl p-6 hover:bg-black hover:border-black transition-all">
                        <div className="text-gray-300 group-hover:text-white mb-4 transition-colors">
                            <ImageIcon size={22} />
                        </div>
                        <p className="font-medium text-black group-hover:text-white transition-colors text-sm">Upload Gallery Photos</p>
                    </Link>
                    <Link href="/admin/settings"
                        className="group border border-gray-100 rounded-xl p-6 hover:bg-black hover:border-black transition-all">
                        <div className="text-gray-300 group-hover:text-white mb-4 transition-colors">
                            <Settings size={22} />
                        </div>
                        <p className="font-medium text-black group-hover:text-white transition-colors text-sm">Edit Page Sections</p>
                    </Link>
                </div>
            </div>

            {/* Recent News */}
            <div>
                <div className="flex items-center justify-between mb-6">
                    <p className="text-xs font-bold uppercase tracking-[0.2em] text-gray-400">Recent News</p>
                    <Link href="/admin/news" className="text-xs font-bold uppercase tracking-widest text-black/30 hover:text-black transition-colors">View All →</Link>
                </div>
                <div className="bg-white border border-gray-100 rounded-xl divide-y divide-gray-50">
                    {recentNews.length > 0 ? (
                        recentNews.map((news) => (
                            <Link key={news.id} href={`/admin/news/${news.id}`} className="flex items-center space-x-4 p-5 hover:bg-gray-50 transition-colors group">
                                <img src={news.image} className="w-12 h-12 rounded-lg object-cover bg-gray-100 flex-shrink-0" alt="" />
                                <div className="flex-1 min-w-0">
                                    <p className="font-medium text-black text-sm truncate group-hover:text-primary transition-colors">{news.title}</p>
                                    <p className="text-xs text-gray-400 mt-1 flex items-center gap-1">
                                        <Clock size={10} /> {new Date(news.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                                    </p>
                                </div>
                                <span className="text-gray-200 group-hover:text-gray-400 text-xs transition-colors">→</span>
                            </Link>
                        ))
                    ) : (
                        <p className="text-center text-gray-400 text-sm font-light italic py-12">No news articles yet.</p>
                    )}
                </div>
            </div>
        </div>
    );
}
