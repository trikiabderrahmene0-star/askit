export default function DashboardLoading() {
  return (
    <div className="space-y-6 animate-pulse pb-12">
      <div className="space-y-2">
        <div className="h-8 w-64 bg-[#E5DFD0] rounded-xl" />
        <div className="h-4 w-96 max-w-full bg-[#EFECE2] rounded-lg" />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="h-32 bg-white rounded-3xl border border-[#E5DFD0]" />
        <div className="h-32 bg-white rounded-3xl border border-[#E5DFD0]" />
        <div className="h-32 bg-white rounded-3xl border border-[#E5DFD0]" />
      </div>

      <div className="h-72 bg-white rounded-3xl border border-[#E5DFD0]" />
    </div>
  );
}
