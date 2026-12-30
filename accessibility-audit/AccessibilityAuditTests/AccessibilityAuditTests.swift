import Vision
import XCTest

/// Runs Apple's accessibility audit (`performAccessibilityAudit()`, the same
/// checks as Xcode's Accessibility Inspector) on K-Pod's screens, in light and
/// dark mode.
///
/// The Maestro flows already check that every control has a name. This audit
/// catches what a name check can't: text too faint to read (contrast), text
/// that doesn't grow with the phone's text size (Dynamic Type) or gets cut
/// off, tap targets that are too small, and elements VoiceOver can't describe.
///
/// Every issue is collected rather than stopping at the first, so one run
/// lists them all. The test fails at the end if there were any.
final class AccessibilityAuditTests: XCTestCase {
  /// K-Pod, installed on the simulator by the e2e workflow. Must match
  /// ios.bundleIdentifier in app.json.
  private let app = XCUIApplication(bundleIdentifier: "dev.bespokebits.kpod")

  private struct Finding {
    let screen: String
    let type: String
    let summary: String
    let element: String
  }

  private var findings: [Finding] = []

  override func setUp() {
    super.setUp()
    continueAfterFailure = true
  }

  func testEveryScreen() throws {
    defer { report() }
    app.launch()

    // With accounts switched off (ACCOUNTS_ENABLED) the app opens on the tabs
    let first = try waitFor("Email address|Library, tab.*", timeout: 60)
    if first.label.lowercased() == "email address" {
      try auditSignedOutScreens()
      try signIn()
    }

    try auditSignedInScreens(theme: "light")
    try toggleDarkMode()
    try auditSignedInScreens(theme: "dark")
    try toggleDarkMode()
  }

  // MARK: - Screens

  private func auditSignedOutScreens() throws {
    audit("Sign in")

    try tap("Sign up")
    try waitFor("Create account")
    audit("Sign up")
    try tap("Sign in")

    try tap("Forgot password", timeout: 10)
    try waitFor("Send reset code")
    audit("Forgot password")
    try tap("Back to sign in")
    try waitFor("Forgot password")
  }

  private func signIn() throws {
    let environment = ProcessInfo.processInfo.environment
    // xcodebuild passes TEST_RUNNER_E2E_TEST_EMAIL in as E2E_TEST_EMAIL
    guard let email = environment["E2E_TEST_EMAIL"], !email.isEmpty,
          let password = environment["E2E_TEST_PASSWORD"], !password.isEmpty
    else {
      XCTFail("E2E_TEST_EMAIL and E2E_TEST_PASSWORD must be set to audit the signed-in screens")
      throw AuditError.missingCredentials
    }

    try type(email, into: app.textFields["Email address"], named: "Email address")
    try type(password, into: app.secureTextFields["Password"], named: "Password")
    // Tapping the heading closes the keyboard so it can't cover the button
    try tap("Welcome back")
    try tap("Sign in")
    try waitFor("Library, tab.*", timeout: 60)
  }

  /// Types `text` and checks it all arrived, starting over if it didn't. A slow
  /// CI Mac can lose letters, and the sign-in then fails with "Incorrect email
  /// or password". Only lengths are compared, since a password field reports
  /// dots, and nothing here prints the text: the logs are public.
  private func type(_ text: String, into field: XCUIElement, named name: String) throws {
    var typed = 0
    for _ in 1...3 {
      field.tap()
      _ = app.keyboards.firstMatch.waitForExistence(timeout: 15)
      sleep(1)
      if typed > 0 {
        field.typeText(String(repeating: XCUIKeyboardKey.delete.rawValue, count: typed))
      }
      field.typeText(text)
      sleep(1)
      typed = (field.value as? String ?? "").count
      if typed == text.count { return }
    }
    XCTFail("\(name): only \(typed) of \(text.count) letters arrived after 3 tries")
    throw AuditError.missing("the text typed into \(name)")
  }

  private func auditSignedInScreens(theme: String) throws {
    try tap("Library, tab.*")
    try waitFor("Add podcast")
    audit("Library (\(theme))")

    // The CI test user's library syncs between runs, so it usually holds the
    // podcast that the discover-and-play flow subscribes to
    let podcast = element("Radiolab, .*")
    if podcast.waitForExistence(timeout: 5) {
      podcast.tap()
      try waitFor("Go back")
      audit("Podcast (\(theme))")
      try tap("Go back")
    }

    try tap("Discover, tab.*")
    try waitFor("Search podcasts")
    audit("Discover (\(theme))")

    try tap("Up Next, tab.*")
    try waitFor("Up Next")
    let before = findings.count
    audit("Up Next (\(theme))")
    if findings.count > before { auditWithCoverArtOffScreen(theme: theme) }

    try tap("Settings, tab.*")
    try waitFor("Dark Mode")
    audit("Settings (\(theme))")

    let pages: [(row: String, name: String)] = [
      ("Listening History.*", "Listening History"),
      ("Notifications.*", "Notifications"),
      ("Player Controls.*", "Player Controls"),
      ("Change Password.*", "Change Password"),
      ("Legal.*", "Legal"),
      ("App Information.*", "App Information"),
    ]
    for page in pages {
      let row = element(page.row)
      guard scrollTo(row) else { continue } // e.g. Change Password with accounts off
      row.tap()
      try waitFor("Go back")
      audit("\(page.name) (\(theme))")
      try tap("Go back")
    }

    scrollTo(element("Dark Mode"), direction: .down)
  }

  private func toggleDarkMode() throws {
    try tap("Settings, tab.*")
    let toggle = app.switches["Dark Mode"]
    guard toggle.waitForExistence(timeout: 10) else {
      XCTFail("Couldn't find the Dark Mode switch")
      throw AuditError.missing("Dark Mode")
    }
    toggle.tap()
  }

  // MARK: - Audit

  /// Audits whatever is on screen now and records every issue under `screen`.
  private func audit(_ screen: String) {
    // Let navigation and fade-in animations finish, or contrast is measured
    // on half-faded text
    sleep(1)
    do {
      try app.performAccessibilityAudit(for: .all) { issue in
        self.findings.append(
          Finding(
            screen: screen,
            type: Self.name(of: issue.auditType),
            summary: issue.compactDescription,
            // Without an element, Apple's longer description is the only
            // clue to what it found
            element: issue.element == nil
              ? "(no element) \(issue.detailedDescription) \(self.unreachableText())"
              : Self.describe(issue.element)
          )
        )
        return true // recorded, so the audit carries on instead of failing here
      }
    } catch {
      XCTFail("\(screen): the audit couldn't run: \(error)")
    }
  }

  /// Narrows down an Up Next issue that names no element. Swiping a card open
  /// slides its cover art off the left edge and leaves most of the rest, so an
  /// issue that goes away came from the art (or the drag handle beside it).
  /// Reported as one extra line, next to everything read and named on screen.
  private func auditWithCoverArtOffScreen(theme: String) {
    let art = app.descendants(matching: .any)
      .matching(NSPredicate(format: "label ENDSWITH %@", " cover art"))
    let rows = art.allElementsBoundByIndex.map { $0.frame.midY }
    let read = everyText().joined(separator: "; ")
    let names = app.descendants(matching: .any).allElementsBoundByIndex
      .filter { !$0.label.isEmpty && $0.frame.minY >= 54 }.prefix(60)
      .map { "\"\($0.label.prefix(120))\" \($0.frame)" }
      .joined(separator: "; ")

    let origin = app.coordinate(withNormalizedOffset: .zero)
    func drag(_ y: CGFloat, from start: CGFloat, to end: CGFloat) {
      origin.withOffset(CGVector(dx: start, dy: y))
        .press(forDuration: 0.05, thenDragTo: origin.withOffset(CGVector(dx: end, dy: y)))
    }
    rows.forEach { drag($0, from: 300, to: 60) }
    sleep(1)

    var issues: [String] = []
    do {
      try app.performAccessibilityAudit(for: .all) { issue in
        issues.append("\(issue.compactDescription) \(Self.describe(issue.element))")
        return true
      }
    } catch {
      issues.append("the audit couldn't run: \(error)")
    }
    let opened = everyText().joined(separator: "; ")
    rows.forEach { drag($0, from: 100, to: 340) }

    findings.append(
      Finding(
        screen: "Up Next (\(theme))",
        type: "clue",
        summary: "with \(rows.count) card(s) swiped open, "
          + (issues.isEmpty ? "no issues" : "still: \(issues.joined(separator: ", "))"),
        element: "Read: \(read). Named: \(names). Read once open: \(opened)"
          .replacingOccurrences(of: "\n", with: " ")
      )
    )
  }

  /// Every line of text in a picture of the screen, below the status bar.
  private func everyText() -> [String] {
    let screenshot = app.screenshot().image
    guard let image = screenshot.cgImage else { return [] }
    let request = VNRecognizeTextRequest()
    request.usesLanguageCorrection = false
    try? VNImageRequestHandler(cgImage: image).perform([request])
    return (request.results ?? []).compactMap { result in
      guard let text = result.topCandidates(1).first else { return nil }
      let box = result.boundingBox
      let left = Int(box.minX * screenshot.size.width)
      let right = Int(box.maxX * screenshot.size.width)
      let y = Int((1 - box.midY) * screenshot.size.height)
      return y < 54 ? nil : "\"\(text.string)\" x\(left)-\(right) y\(y)"
    }
  }

  /// "Potentially inaccessible text" names no element: the audit read text in
  /// a picture of the screen that isn't in the name of the element at that
  /// spot. This does the same comparison and lists the words, with where they
  /// are and what is there instead, so the log says what to fix.
  private func unreachableText() -> String {
    let screenshot = app.screenshot().image
    guard let image = screenshot.cgImage else { return "" }
    let request = VNRecognizeTextRequest()
    request.recognitionLevel = .accurate
    request.usesLanguageCorrection = false
    do {
      try VNImageRequestHandler(cgImage: image).perform([request])
    } catch {
      return "Couldn't read the screenshot: \(error)"
    }

    func plain(_ text: String) -> String {
      text.lowercased().filter { $0.isLetter || $0.isNumber }
    }
    let named = app.descendants(matching: .any).allElementsBoundByIndex
      .map { (name: "\($0.label) \($0.value as? String ?? "")", frame: $0.frame) }
      .filter { !plain($0.name).isEmpty }
    let missing = (request.results ?? []).compactMap { result -> String? in
      guard let text = result.topCandidates(1).first?.string else { return nil }
      let words = plain(text)
      // Vision measures from the bottom left, as a fraction of the picture
      let box = result.boundingBox
      let center = CGPoint(
        x: box.midX * screenshot.size.width,
        y: (1 - box.midY) * screenshot.size.height
      )
      let here = named.filter { $0.frame.contains(center) }
      let isStatusBar = center.y < 54
      if words.isEmpty || isStatusBar || here.contains(where: { plain($0.name).contains(words) }) {
        return nil
      }
      // The smallest element at that spot is the one VoiceOver would read
      let nearest = here.min { $0.frame.width * $0.frame.height < $1.frame.width * $1.frame.height }
      return "\"\(text)\" at x\(Int(center.x)) y\(Int(center.y)), inside "
        + (nearest.map { "\"\($0.name.prefix(120))\" \($0.frame)" } ?? "nothing named")
    }
    if missing.isEmpty {
      let onScreen = named.filter { $0.frame.minY >= 54 }.prefix(40)
        .map { "\"\($0.name.prefix(120))\" \($0.frame)" }
      return "All the text read here is named. On screen: \(onScreen.joined(separator: "; "))"
    }
    return "Text not in the name of what's there: \(missing.joined(separator: "; "))"
  }

  /// Reports each distinct issue once, with every screen it appeared on, as
  /// a test failure that starts with [audit]. xcodebuild prints failures in
  /// its log (it doesn't print a UI test's own output), so the workflow can
  /// pick these lines out. Any issue fails the test.
  private func report() {
    var order: [String] = []
    var screens: [String: [String]] = [:]
    for finding in findings {
      let key = "[\(finding.type)] \(finding.summary): \(finding.element)"
      if screens[key] == nil { order.append(key) }
      screens[key, default: []].append(finding.screen)
    }
    for key in order {
      XCTFail("[audit] \(key) | on: \(screens[key, default: []].joined(separator: ", "))")
    }
    if !order.isEmpty {
      XCTFail("[audit] \(findings.count) issue(s), \(order.count) distinct")
    }
  }

  private static func name(of type: XCUIAccessibilityAuditType) -> String {
    let known: [(XCUIAccessibilityAuditType, String)] = [
      (.contrast, "contrast"),
      (.dynamicType, "dynamic type"),
      (.textClipped, "text clipped"),
      (.hitRegion, "hit region"),
      (.sufficientElementDescription, "element description"),
      (.elementDetection, "element detection"),
      (.trait, "trait"),
    ]
    return known.first { type.contains($0.0) }?.1 ?? "type \(type.rawValue)"
  }

  private static func describe(_ element: XCUIElement?) -> String {
    guard let element, element.exists else { return "(no element)" }
    let name = element.label.isEmpty ? element.identifier : element.label
    let frame = element.frame
    return "\"\(name.prefix(60))\" (\(element.elementType.rawValue)) at "
      + "x\(Int(frame.minX)) y\(Int(frame.minY)) \(Int(frame.width))x\(Int(frame.height))"
  }

  // MARK: - Finding elements

  private enum AuditError: Error {
    case missing(String)
    case missingCredentials
  }

  /// The first element whose VoiceOver name matches `pattern` in full,
  /// ignoring case (the same matching Maestro uses). Buttons come first, so
  /// "Sign in" finds the button rather than a heading with the same words.
  private func element(_ pattern: String) -> XCUIElement {
    let predicate = NSPredicate(format: "label MATCHES[c] %@", pattern)
    let button = app.buttons.matching(predicate).firstMatch
    if button.exists { return button }
    return app.descendants(matching: .any).matching(predicate).firstMatch
  }

  @discardableResult
  private func waitFor(_ pattern: String, timeout: TimeInterval = 15) throws -> XCUIElement {
    let deadline = Date().addingTimeInterval(timeout)
    repeat {
      let match = element(pattern)
      if match.exists { return match }
      usleep(250_000)
    } while Date() < deadline
    // Says what was there instead (names only: a field's typed text is its
    // value, which this leaves out)
    let seen = app.descendants(matching: .any).allElementsBoundByIndex
      .map(\.label).filter { !$0.isEmpty }.prefix(30).joined(separator: " / ")
    XCTFail("Couldn't find \"\(pattern)\" within \(Int(timeout))s. On screen: \(seen)")
    throw AuditError.missing(pattern)
  }

  private func tap(_ pattern: String, timeout: TimeInterval = 15) throws {
    try waitFor(pattern, timeout: timeout).tap()
  }

  /// Swipes until `element` can be tapped. Returns false if it never appears.
  @discardableResult
  private func scrollTo(_ element: XCUIElement, direction: ScrollDirection = .up) -> Bool {
    for _ in 0..<8 {
      if element.exists && element.isHittable { return true }
      switch direction {
      case .up: app.swipeUp()
      case .down: app.swipeDown()
      }
    }
    return element.exists && element.isHittable
  }

  private enum ScrollDirection { case up, down }
}
