// swift-tools-version:5.9
import PackageDescription

let package = Package(
    name: "Gnomelets",
    platforms: [
        .macOS(.v12)
    ],
    targets: [
        .executableTarget(
            name: "Gnomelets",
            path: "Sources/Gnomelets",
            resources: [
                .copy("Resources/images")
            ]
        )
    ]
)
