export default function Loading() {
    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-white dark:bg-[#221016] fade-in">
            <div className="flex flex-col items-center gap-4">
                {/* Spinner */}
                <div className="relative h-14 w-14">
                    <div className="absolute inset-0 rounded-full border-2 border-[#b89e7f]/40" />
                    <div className="absolute inset-0 rounded-full border-t-2 border-[#832729] animate-spin" />
                </div>
                <p className="text-xs tracking-[0.35em] text-[#832729] font-semibold">
                    JEWELLES
                </p>
            </div>
        </div>
    );
}
