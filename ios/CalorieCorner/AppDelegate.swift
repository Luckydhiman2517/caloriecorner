import UIKit
import Firebase

@main
class AppDelegate: UIResponder, UIApplicationDelegate {
  func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
  ) -> Bool {
    // Firebase Phone Auth (React Native Firebase) reads ios/CalorieCorner/GoogleService-Info.plist.
    FirebaseApp.configure()
    return true
  }
}
