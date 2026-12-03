local util = module:require 'util';
local is_healthcheck_room = util.is_healthcheck_room;

module:hook('muc-room-created', function(event)
    local room = event.room;
    if is_healthcheck_room(room.jid) then
        return;
    end
    if not room.jitsiMetadata then
        room.jitsiMetadata = {};
    end
    room.jitsiMetadata.asyncTranscription = true;
    local room_name = room.jid:match("^([^@]+)@");
    if room_name then
        room.jitsiMetadata.transcription = room.jitsiMetadata.transcription or {};
        room.jitsiMetadata.transcription.urlParams = room.jitsiMetadata.transcription.urlParams or {};
        -- Use the application room name as the proxy session ID so transcript
        -- events can be mapped back to the persisted Meeting record.
        room.jitsiMetadata.transcription.urlParams.sessionId = room_name;
    end
    module:log('info', 'Enabled async transcription for room %s', room.jid);
end, -2);
