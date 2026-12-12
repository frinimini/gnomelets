import AppKit

Settings.registerDefaults()

let options = LaunchOptions.parse()

let app = NSApplication.shared
let delegate = AppDelegate(options: options)
app.delegate = delegate

// Agent app: no Dock icon, no menu bar app name — it just floats gnomelets.
app.setActivationPolicy(.accessory)

app.run()
