export default function Home() {
  return (
    <div className="flex flex-col items-center justify-center min-h-[50vh] text-center space-y-6">
      <h2 className="text-4xl font-bold text-white tracking-widest">REAL LEVELING</h2>
      <p className="text-xl text-gray-400 max-w-lg">
        The real-world RPG that turns your daily life into a game.
      </p>
      <div className="flex space-x-4 mt-8">
        <a href="/privacy" className="px-6 py-3 bg-gray-900 hover:bg-gray-800 rounded-xl text-white font-medium transition-colors border border-gray-800">
          Privacy Policy
        </a>
        <a href="/terms" className="px-6 py-3 bg-gray-900 hover:bg-gray-800 rounded-xl text-white font-medium transition-colors border border-gray-800">
          Terms & Conditions
        </a>
      </div>
    </div>
  );
}
