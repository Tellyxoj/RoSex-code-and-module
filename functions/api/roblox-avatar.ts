const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Content-Type": "application/json; charset=utf-8",
};

function categorizeAsset(typeId: number, typeName: string): string {
  const name = typeName.toLowerCase();
  if (typeId === 18 || name === "face") return "face";
  if (typeId === 79 || name === "dynamichead") return "dynamicHead";
  if (typeId === 11 || name === "shirt") return "shirt";
  if (typeId === 2 || name === "tshirt") return "tshirt";
  if (typeId === 12 || name === "pants") return "pants";
  if (typeId === 8 || name === "hat") return "hat";
  if (typeId === 41 || name === "hairaccessory") return "hair";
  if (typeId === 42 || name === "faceaccessory") return "faceAccessory";
  if (typeId === 43 || name === "neckaccessory") return "neckAccessory";
  if (typeId === 44 || name === "shoulderaccessory") return "shoulderAccessory";
  if (typeId === 45 || name === "frontaccessory") return "frontAccessory";
  if (typeId === 46 || name === "backaccessory") return "backAccessory";
  if (typeId === 47 || name === "waistaccessory") return "waistAccessory";
  if (typeId === 76 || name === "eyebrowaccessory") return "eyebrowAccessory";
  if (typeId === 77 || name === "eyelashaccessory") return "eyelashAccessory";
  if (typeId === 64 || typeId === 67 || typeId === 68) return "layeredTop";
  if (typeId === 65 || typeId === 69 || typeId === 72) return "layeredBottom";
  if (typeId === 19 || name === "gear") return "gear";
  if ((typeId >= 27 && typeId <= 31) || typeId === 17) return "bodyPart";
  if ((typeId >= 48 && typeId <= 56) || typeId === 61 || typeId === 78) return "animation";
  return "other";
}

function normalizeHex(raw: unknown, fallback = "F5CD30"): string {
  if (typeof raw !== "string") return `#${fallback}`;
  const clean = raw.replace("#", "").trim();
  return /^[0-9a-fA-F]{6}$/.test(clean) ? `#${clean}` : `#${fallback}`;
}

export const onRequest = async ({ request }: { request: Request }) => {
  if (request.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  const username = new URL(request.url).searchParams.get("username")?.trim();
  if (!username || username.length > 20 || !/^[A-Za-z0-9_]+$/.test(username)) {
    return Response.json({ error: "Enter a valid Roblox username." }, { status: 400, headers: corsHeaders });
  }

  try {
    const lookup = await fetch("https://users.roblox.com/v1/usernames/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ usernames: [username], excludeBannedUsers: false }),
    });
    if (!lookup.ok) throw new Error("Roblox username lookup is temporarily unavailable.");
    const lookupData = (await lookup.json()) as {
      data?: Array<{ id: number; name: string; displayName: string }>;
    };
    const user = lookupData.data?.[0];
    if (!user) {
      return Response.json({ error: "Roblox username not found." }, { status: 404, headers: corsHeaders });
    }

    const [avatarResponse, thumbResponse, headshotResponse] = await Promise.all([
      fetch(`https://avatar.roblox.com/v4/avatar/users/${user.id}`),
      fetch(
        `https://thumbnails.roblox.com/v1/users/avatar?userIds=${user.id}&size=420x420&format=Png&isCircular=false`
      ),
      fetch(
        `https://thumbnails.roblox.com/v1/users/avatar-headshot?userIds=${user.id}&size=420x420&format=Png&isCircular=false`
      ),
    ]);
    if (!avatarResponse.ok) throw new Error("Could not retrieve this user's avatar configuration.");

    const rawAvatar = (await avatarResponse.json()) as {
      avatarModel?: {
        scales?: Record<string, number>;
        playerAvatarType?: string;
        bodyColors?: Record<string, string>;
        assets?: Array<{ id: number; name?: string; assetType?: { id?: number; name?: string } }>;
      };
      scales?: Record<string, number>;
      playerAvatarType?: string;
      bodyColors?: Record<string, string>;
      assets?: Array<{ id: number; name?: string; assetType?: { id?: number; name?: string } }>;
    };

    const model = rawAvatar.avatarModel ?? rawAvatar;
    const rawColors = model.bodyColors ?? {};
    const rawScales = model.scales ?? {};
    const thumbData = thumbResponse.ok
      ? ((await thumbResponse.json()) as { data?: Array<{ imageUrl?: string }> })
      : null;
    const headshotData = headshotResponse.ok
      ? ((await headshotResponse.json()) as { data?: Array<{ imageUrl?: string }> })
      : null;

    const assets = (Array.isArray(model.assets) ? model.assets : []).map((asset) => {
      const assetTypeId = asset.assetType?.id ?? 0;
      const assetTypeName = asset.assetType?.name ?? "Asset";
      return {
        id: asset.id,
        name: asset.name ?? assetTypeName,
        assetTypeId,
        assetTypeName,
        category: categorizeAsset(assetTypeId, assetTypeName),
        thumbnailUrl: null,
        textureAssetId: null,
        meshAssetId: null,
      };
    });

    return Response.json(
      {
        user: { id: user.id, username: user.name, displayName: user.displayName },
        playerAvatarType: model.playerAvatarType === "R6" ? "R6" : "R15",
        bodyColors: {
          headColor: normalizeHex(rawColors.headColor),
          torsoColor: normalizeHex(rawColors.torsoColor),
          leftArmColor: normalizeHex(rawColors.leftArmColor),
          rightArmColor: normalizeHex(rawColors.rightArmColor),
          leftLegColor: normalizeHex(rawColors.leftLegColor),
          rightLegColor: normalizeHex(rawColors.rightLegColor),
        },
        scales: {
          height: typeof rawScales.height === "number" ? rawScales.height : 1,
          width: typeof rawScales.width === "number" ? rawScales.width : 1,
          head: typeof rawScales.head === "number" ? rawScales.head : 1,
          depth: typeof rawScales.depth === "number" ? rawScales.depth : 1,
          proportion: typeof rawScales.proportion === "number" ? rawScales.proportion : 0,
          bodyType: typeof rawScales.bodyType === "number" ? rawScales.bodyType : 0,
        },
        thumbnail: thumbData?.data?.[0]?.imageUrl ?? null,
        headshot: headshotData?.data?.[0]?.imageUrl ?? null,
        model3d: null,
        model3dStatus: "unavailable",
        authConfigured: false,
        assets,
      },
      { headers: corsHeaders }
    );
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Roblox avatar lookup failed." },
      { status: 502, headers: corsHeaders }
    );
  }
};
