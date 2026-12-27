import SwiftUI

// Xcode needs every UI test target to have an app of its own. The audit never
// uses this one: it drives K-Pod by its bundle ID.
@main
struct AuditHostApp: App {
  var body: some Scene {
    WindowGroup {
      Text("Hosts K-Pod's accessibility audit")
    }
  }
}
