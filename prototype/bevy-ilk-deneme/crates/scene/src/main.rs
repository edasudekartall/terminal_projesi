//! 3D sahne: avlu, duvarlar, fabrika binası, fırın bacası ve paletler.
//! Kamera: farenin sol tuşuyla sürükleyerek döndür, tekerlekle yakınlaş,
//! WASD ile hareket et. [T] ışık modunu değiştirir (gün batımı, öğle, gece).

use bevy::input::mouse::{AccumulatedMouseMotion, AccumulatedMouseScroll};
use bevy::pbr::{DistanceFog, FogFalloff};
use bevy::prelude::*;

fn main() {
    App::new()
        .add_plugins(DefaultPlugins.set(WindowPlugin {
            primary_window: Some(Window {
                title: "terminal_projesi".into(),
                canvas: Some("#view".into()),
                fit_canvas_to_parent: true,
                prevent_default_event_handling: false,
                ..default()
            }),
            ..default()
        }))
        .insert_resource(ClearColor(Color::srgb(0.043, 0.051, 0.059)))
        .insert_resource(Lighting::Sunset)
        .add_systems(Startup, (spawn_world, spawn_camera_and_light))
        .add_systems(Update, (orbit_camera, cycle_lighting, apply_lighting))
        .run();
}

#[derive(Resource, Clone, Copy, PartialEq, Eq)]
enum Lighting {
    Sunset,
    Noon,
    Night,
}

impl Lighting {
    fn next(self) -> Self {
        match self {
            Lighting::Sunset => Lighting::Noon,
            Lighting::Noon => Lighting::Night,
            Lighting::Night => Lighting::Sunset,
        }
    }
}

#[derive(Component)]
struct Sun;

#[derive(Component)]
struct OrbitCam {
    focus: Vec3,
    yaw: f32,
    pitch: f32,
    distance: f32,
}

fn spawn_world(
    mut commands: Commands,
    mut meshes: ResMut<Assets<Mesh>>,
    mut materials: ResMut<Assets<StandardMaterial>>,
) {
    let mat = |m: &mut Assets<StandardMaterial>, r: f32, g: f32, b: f32, rough: f32| {
        m.add(StandardMaterial {
            base_color: Color::srgb(r, g, b),
            perceptual_roughness: rough,
            ..default()
        })
    };

    let grass = mat(&mut materials, 0.20, 0.27, 0.14, 0.95);
    let stone = mat(&mut materials, 0.46, 0.43, 0.38, 0.9);
    let plaster = mat(&mut materials, 0.78, 0.74, 0.66, 0.8);
    let roof = mat(&mut materials, 0.24, 0.16, 0.13, 0.7);
    let wood = mat(&mut materials, 0.52, 0.38, 0.22, 0.85);
    let brick = mat(&mut materials, 0.48, 0.22, 0.16, 0.85);
    let glow = materials.add(StandardMaterial {
        base_color: Color::srgb(1.0, 0.70, 0.28),
        emissive: LinearRgba::rgb(6.0, 3.2, 0.9),
        ..default()
    });

    let cuboid = |m: &mut Assets<Mesh>, x: f32, y: f32, z: f32| m.add(Cuboid::new(x, y, z));

    // Zemin
    commands.spawn((
        Mesh3d(meshes.add(Plane3d::default().mesh().size(80.0, 80.0))),
        MeshMaterial3d(grass),
    ));

    // Çevre taş duvarları (kuzeyde bir kapı boşluğu)
    let half = 30.0;
    let wall_h = 2.4;
    for (pos, size) in [
        (Vec3::new(0.0, wall_h / 2.0, half), Vec3::new(60.0, wall_h, 0.6)),
        (Vec3::new(-half, wall_h / 2.0, 0.0), Vec3::new(0.6, wall_h, 60.0)),
        (Vec3::new(half, wall_h / 2.0, 0.0), Vec3::new(0.6, wall_h, 60.0)),
        (Vec3::new(-17.0, wall_h / 2.0, -half), Vec3::new(26.0, wall_h, 0.6)),
        (Vec3::new(17.0, wall_h / 2.0, -half), Vec3::new(26.0, wall_h, 0.6)),
    ] {
        commands.spawn((
            Mesh3d(cuboid(&mut meshes, size.x, size.y, size.z)),
            MeshMaterial3d(stone.clone()),
            Transform::from_translation(pos),
        ));
    }

    // Ana fabrika binası ve eğimli çatı
    commands.spawn((
        Mesh3d(cuboid(&mut meshes, 22.0, 7.0, 14.0)),
        MeshMaterial3d(plaster.clone()),
        Transform::from_xyz(0.0, 3.5, 8.0),
    ));
    for side in [-1.0_f32, 1.0] {
        commands.spawn((
            Mesh3d(cuboid(&mut meshes, 23.0, 0.3, 8.2)),
            MeshMaterial3d(roof.clone()),
            Transform::from_xyz(0.0, 8.1, 8.0 + side * 3.6)
                .with_rotation(Quat::from_rotation_x(side * 0.38)),
        ));
    }

    // Sıcak ışık sızan kapı
    commands.spawn((
        Mesh3d(cuboid(&mut meshes, 4.2, 4.2, 0.1)),
        MeshMaterial3d(glow.clone()),
        Transform::from_xyz(0.0, 2.1, 0.95),
    ));

    // Fırın bacası
    commands.spawn((
        Mesh3d(meshes.add(Cylinder::new(0.9, 14.0))),
        MeshMaterial3d(brick),
        Transform::from_xyz(9.0, 7.0, 13.0),
    ));

    // Ofis bloğu
    commands.spawn((
        Mesh3d(cuboid(&mut meshes, 8.0, 3.5, 6.0)),
        MeshMaterial3d(plaster),
        Transform::from_xyz(-16.0, 1.75, 10.0),
    ));

    // Avludaki palet yığınları
    let pallet = cuboid(&mut meshes, 1.2, 0.15, 1.0);
    for (i, base) in [Vec3::new(-8.0, 0.0, -6.0), Vec3::new(-5.5, 0.0, -9.0), Vec3::new(7.0, 0.0, -7.0)]
        .into_iter()
        .enumerate()
    {
        for level in 0..(4 + i * 2) {
            commands.spawn((
                Mesh3d(pallet.clone()),
                MeshMaterial3d(wood.clone()),
                Transform::from_translation(base + Vec3::Y * (0.075 + level as f32 * 0.17))
                    .with_rotation(Quat::from_rotation_y(level as f32 * 0.05)),
            ));
        }
    }
}

fn spawn_camera_and_light(mut commands: Commands) {
    commands.spawn((
        Camera3d::default(),
        Transform::default(),
        OrbitCam {
            focus: Vec3::new(0.0, 2.0, 4.0),
            yaw: 0.6,
            pitch: 0.35,
            distance: 38.0,
        },
        DistanceFog {
            color: Color::srgb(0.35, 0.27, 0.22),
            falloff: FogFalloff::Linear { start: 30.0, end: 140.0 },
            ..default()
        },
    ));

    commands.spawn((
        Sun,
        DirectionalLight {
            shadow_maps_enabled: true,
            ..default()
        },
        Transform::default(),
    ));
}

fn orbit_camera(
    mut q: Query<(&mut OrbitCam, &mut Transform)>,
    buttons: Res<ButtonInput<MouseButton>>,
    keys: Res<ButtonInput<KeyCode>>,
    motion: Res<AccumulatedMouseMotion>,
    scroll: Res<AccumulatedMouseScroll>,
    time: Res<Time>,
) {
    for (mut cam, mut tf) in &mut q {
        if buttons.pressed(MouseButton::Left) {
            cam.yaw -= motion.delta.x * 0.005;
            cam.pitch = (cam.pitch + motion.delta.y * 0.004).clamp(0.05, 1.4);
        }
        cam.distance = (cam.distance - scroll.delta.y * 1.5).clamp(6.0, 90.0);

        let forward = Vec3::new(-cam.yaw.sin(), 0.0, -cam.yaw.cos());
        let right = Vec3::new(forward.z * -1.0, 0.0, forward.x);
        let mut step = Vec3::ZERO;
        if keys.pressed(KeyCode::KeyW) { step += forward; }
        if keys.pressed(KeyCode::KeyS) { step -= forward; }
        if keys.pressed(KeyCode::KeyD) { step += right; }
        if keys.pressed(KeyCode::KeyA) { step -= right; }
        cam.focus += step.normalize_or_zero() * 12.0 * time.delta_secs();

        let offset = Vec3::new(
            cam.yaw.sin() * cam.pitch.cos(),
            cam.pitch.sin(),
            cam.yaw.cos() * cam.pitch.cos(),
        ) * cam.distance;
        *tf = Transform::from_translation(cam.focus + offset).looking_at(cam.focus, Vec3::Y);
    }
}

fn cycle_lighting(keys: Res<ButtonInput<KeyCode>>, mut lighting: ResMut<Lighting>) {
    if keys.just_pressed(KeyCode::KeyT) {
        *lighting = lighting.next();
    }
}

fn apply_lighting(
    lighting: Res<Lighting>,
    mut sun: Query<(&mut DirectionalLight, &mut Transform), With<Sun>>,
    mut fog: Query<&mut DistanceFog>,
    mut clear: ResMut<ClearColor>,
) {
    if !lighting.is_changed() {
        return;
    }
    let (sun_color, lux, elevation, sky) = match *lighting {
        Lighting::Sunset => (Color::srgb(1.0, 0.68, 0.40), 9_000.0, 0.22, Color::srgb(0.35, 0.27, 0.22)),
        Lighting::Noon => (Color::srgb(1.0, 0.97, 0.92), 30_000.0, 1.05, Color::srgb(0.62, 0.70, 0.78)),
        Lighting::Night => (Color::srgb(0.55, 0.65, 0.95), 400.0, 0.6, Color::srgb(0.03, 0.04, 0.07)),
    };
    for (mut light, mut tf) in &mut sun {
        light.color = sun_color;
        light.illuminance = lux;
        *tf = Transform::from_rotation(Quat::from_euler(EulerRot::YXZ, 0.9, -elevation, 0.0));
    }
    for mut f in &mut fog {
        f.color = sky;
    }
    clear.0 = sky;
}
