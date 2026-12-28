"use client";

export default function Error({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  const message =
    error.message?.trim() ||
    "Halaman gagal dimuat. Coba lagi setelah beberapa saat.";

  return (
    <div className="mx-auto flex min-h-[50vh] max-w-lg flex-col justify-center px-6 py-16">
      <h1 className="text-lg font-semibold text-slate-900">Tidak bisa memuat halaman</h1>
      <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
        {message}
      </p>
      <button
        type="button"
        onClick={() => retry()}
        className="mt-4 w-fit rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
      >
        Coba lagi
      </button>
    </div>
  );
}
