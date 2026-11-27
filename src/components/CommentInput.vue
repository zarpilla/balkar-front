<script lang="ts">
import { ref, defineEmits, onMounted } from 'vue'
import { Api } from '@/service/api'
import { useAuthStore } from '@/stores/auth'
import FileUploadMessage from '@/components/FileUploadMessage.vue'
import { id } from 'date-fns/locale'
import MentionableInput from '@/components/MentionableInput.vue'
import AvatarImage from '@/components/AvatarImage.vue'
import { computed } from 'vue'
import 'floating-vue/dist/style.css'

export default {
  props: {
    channel: {
      type: Number,
      required: true
    },
    parent: {
      type: Number,
      required: true
    },
    placeholder: {
      type: String,
      required: true
    },
    modal: {
      type: Boolean,
      default: false
    },
    text: {
      type: String,
      default: ''
    },
    id: {
      type: Number,
      default: 0
    },
    users: {
      type: Array,
      default: () => []
    }
  },
  components: {
    FileUploadMessage,
    MentionableInput,
    AvatarImage
  },
  setup(props, { emit }) {
    const message = ref(props.text)
    const textarea = ref(null)

    const authStore = useAuthStore()

    defineEmits<{
      (e: 'post', msg: any): any
    }>()

    const replaceAll = (string: string, search: string, replace: string) => {
      return string.split(search).join(replace)
    }

    const postMessage = async () => {
      // Send the message to the API
      // You can use axios or any other HTTP library to make the request
      // Example using axios:
      if (!message.value) {
        return
      }

      const mentioned = []
      let commentValue = message.value + ' '
      console.log('commentValue', commentValue)
      for (let i = 0; i < props.users.length; i++) {
        const user:any = props.users[i]
        if (commentValue.includes(`@${user.name} `)) {
          commentValue = replaceAll(commentValue, `@${user.name} ${user.lastname}`, `@[${user.name} ${user.lastname}](${user.id}) `)
          mentioned.push(user.id)
        }
      }

      if (props.id === 0) {

        const response = await Api.messages.create({
          channel: props.channel,
          parent: props.parent > 0 ? props.parent : null,
          text: commentValue,
          mentioned: mentioned
        })

        const message2 = {
          id: response.data.data.id,
          ...response.data.data.attributes,
          channel: props.channel,
          userId: authStore.userId,
          username: authStore.userName
        }
        emit('post', message2)
      } else {
        const response = await Api.messages.update(props.id.toString(), {
          text: commentValue
        })

        const message2 = {
          id: response.data.data.id,
          ...response.data.data.attributes,
          channel: props.channel,
          userId: authStore.userId,
          username: authStore.userName
        }
        emit('post', message2)
      }

      message.value = ''
      setTimeout(() => {
        resize()
      }, 10)
    }
    const resize = () => {
      const textareaEl: any = textarea.value
      if (!textareaEl) return
      textareaEl.style.height = 'auto'
      if (message.value && message.value.length > 80) {
        textareaEl.style.height = `${textareaEl.scrollHeight}px`
      } else {
        textareaEl.style.height = `${textareaEl.scrollHeight - 30}px`
      }
    }

    const uploaded = (payload: any) => {
      emit('post', {
        id: payload.id,
        file: payload.file,
        channel: props.channel,
        userId: authStore.userId,
        username: authStore.userName,
        parent: props.parent
      })
    }

    const onApply = (item: any, key: any, replacedWith: any) => {
      console.log(item, `has been replaced with ${replacedWith}`, key)
    }

    const mentionables = computed(() => {
      return props.users.map((user: any) => {
        return {
          key: user.id,
          value: `${user.name} ${user.lastname}`,
          avatar: user.avatar
        }
      })
    })

    onMounted(() => {
      if (textarea.value) {
        const textareaEl: any = textarea.value
        textareaEl.addEventListener('input', () => {
          resize()
        })
        textareaEl.addEventListener('keydown', (event: any) => {
          if (event.key === 'Enter' && !event.ctrlKey && !event.shiftKey && !event.altKey) {
            postMessage()
          }
        })
        if (props.text) {
          setTimeout(() => {
            resize()
          }, 1000)
        }
      }
    })

    return {
      message,
      postMessage,
      textarea,
      uploaded,
      onApply,
      mentionables,
    }
  }
}
</script>

<template>
  <div class="zposition-relative">
    <div class="d-flex">
      <div class="w-100 position-relative zmt-5" :class="{ 'mt-3': true, 'zmt-2': !modal }">
        <!-- <textarea
          class="w-100"
          v-model="message"
          :placeholder="placeholder"
          ref="textarea"
        ></textarea> -->

        <MentionableInput
          placeholder="Comment..."
          @apply="onApply"
          :keys="['@']"
          :items="mentionables"
          offset="6"
          insert-space
          :empty-text="
            message !== undefined && message !== null && (message === '' || message === '<br>')
              ? true
              : false
          "
        >
          <textarea id="mention" class="mention" tag="div" v-model="message"></textarea>

          <template #no-result> </template>

          <template #item-thekey="{ item }">
            <div class="d-flex person-name involved-user zmb-2">
              <AvatarImage
                class="me-2 mb-0"
                :size="24"
                :url="item.avatar"
                :name="item.value"
              ></AvatarImage>
              
              <span class="mt-0 item-val" >
                {{ item.value }}
              </span>
            </div>
          </template>
        </MentionableInput>

        <span class="position-absolute send" @click="postMessage">
          <svg xmlns="http://www.w3.org/2000/svg" height="24" viewBox="0 -960 960 960" width="24">
            <path
              d="M120-160v-640l760 320-760 320Zm80-120 474-200-474-200v140l240 60-240 60v140Zm0 0v-400 400Z"
            />
          </svg>
        </span>
      </div>
      <span class="ms-auto" v-if="id === 0">
        <file-upload-message :channel="channel" :parent="parent" @uploaded="uploaded">
        </file-upload-message>
      </span>
    </div>
  </div>
</template>

<style scoped>
textarea {
  width: 100%;
  height: 100px;
  border: 1px solid var(--neutral-black, #000000);
  height: 42px;
  border-radius: 20px;
  line-height: 30px;
  padding: 5px 20px;
  resize: none;
  background: #fff;
  border-top-right-radius: 0;
  border-bottom-right-radius: 0;
}
textarea:focus {
  outline: none;
  border: 1px solid var(--neutral-black, #000000);
}
.send {
  right: 20px;
  bottom: 18px;
  cursor: pointer;
  z-index: 100;
}
.item-val{
  padding-top: 2px;
}
.involved-user:hover {
  cursor: pointer;
  font-weight: bold;
}
</style>
